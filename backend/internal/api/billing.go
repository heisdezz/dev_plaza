package api

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/security"

	"dev_plaza/backend/internal/paystack"
	"dev_plaza/backend/internal/plans"
)

// RegisterBillingRoutes exposes Dev Plaza's own fee billing endpoints
// (subscriptions, Paystack checkout + verify + webhook, cancellations, grace simulation).
// Strictly separate from buyer-seller transactions.
func RegisterBillingRoutes(se *core.ServeEvent, app core.App, ps *paystack.Client, frontendURL string) {
	frontendURL = strings.TrimRight(frontendURL, "/")
	callbackURL := frontendURL + "/dashboard/billing/callback"

	se.Router.GET("/api/dev-plaza/plans", func(e *core.RequestEvent) error {
		return e.JSON(http.StatusOK, map[string]any{
			"plans": plans.LoadActive(app),
			"boostPrices": map[string]int{
				"7":  plans.BoostPriceNGN(7),
				"14": plans.BoostPriceNGN(14),
				"30": plans.BoostPriceNGN(30),
			},
			"verificationFees": map[string]int{
				"1": plans.VerificationFeeNGN(1),
				"2": plans.VerificationFeeNGN(2),
			},
			"paystackEnabled": ps != nil,
		})
	})

	// Subscribe or upgrade/downgrade plan.
	// When Paystack is configured and the plan is paid, returns authorizationUrl
	// for checkout; free plans and unconfigured dev mode apply immediately.
	se.Router.POST("/api/dev-plaza/billing/subscribe", func(e *core.RequestEvent) error {
		var payload struct {
			Plan string `json:"plan"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		spec, ok := plans.FindBySlug(app, payload.Plan)
		if !ok || !spec.IsActive {
			return e.BadRequestError("Unknown or inactive plan.", nil)
		}
		if e.Auth.GetInt("verificationTier") < spec.RequiredTier {
			return e.ForbiddenError(
				fmt.Sprintf("Tier %d verification is required for the %s plan.", spec.RequiredTier, spec.Name),
				nil,
			)
		}

		if spec.MonthlyPriceNGN > 0 && ps != nil {
			if blocked, msg := checkDuplicatePendingCheckout(app, ps, e.Auth.Id, "subscription", spec.ID); blocked {
				return e.JSON(http.StatusConflict, map[string]any{"message": msg})
			}
			ref := "DP-SUB-" + security.RandomString(12)
			initRes, err := ps.Initialize(context.Background(), paystack.InitRequest{
				Email:       e.Auth.Email(),
				AmountNGN:   spec.MonthlyPriceNGN,
				Reference:   ref,
				CallbackURL: callbackURL,
				Metadata: map[string]any{
					"kind":   "subscription",
					"userId": e.Auth.Id,
					"plan":   spec.ID,
				},
			})
			if err != nil {
				return e.BadRequestError("Paystack error: "+err.Error(), nil)
			}
			recordBillingEventWithRef(app, e.Auth.Id, "subscription", spec.ID, spec.MonthlyPriceNGN, "pending", ref, fmt.Sprintf("Pending %s plan checkout", spec.Name))
			return e.JSON(http.StatusOK, map[string]any{
				"mode":             "paystack",
				"authorizationUrl": initRes.AuthorizationURL,
				"reference":        initRes.Reference,
			})
		}

		paused := applySubscription(app, e.Auth, spec, "paid", fmt.Sprintf("Subscribed to %s plan", spec.Name), "")
		return e.JSON(http.StatusOK, map[string]any{
			"mode":           "instant",
			"plan":           spec.ID,
			"planStatus":     "active",
			"boostCredits":   e.Auth.GetInt("boostCredits"),
			"pausedListings": paused,
		})
	}).Bind(apis.RequireAuth("users"))

	// Verify a Paystack transaction after redirect back to /dashboard/billing/callback.
	se.Router.POST("/api/dev-plaza/billing/verify", func(e *core.RequestEvent) error {
		if ps == nil {
			return e.BadRequestError("Paystack is not configured.", nil)
		}
		var payload struct {
			Reference string `json:"reference"`
		}
		if err := e.BindBody(&payload); err != nil || strings.TrimSpace(payload.Reference) == "" {
			return e.BadRequestError("Payment reference is required.", nil)
		}

		vr, err := ps.Verify(context.Background(), strings.TrimSpace(payload.Reference))
		if err != nil {
			return e.BadRequestError("Could not verify transaction: "+err.Error(), nil)
		}
		if vr.Status != "success" {
			return e.BadRequestError(fmt.Sprintf("Payment not completed (status: %s).", vr.Status), nil)
		}

		result, err := fulfillPaystackTransaction(app, vr)
		if err != nil {
			return e.BadRequestError(err.Error(), nil)
		}
		return e.JSON(http.StatusOK, result)
	}).Bind(apis.RequireAuth("users"))

	// Paystack webhook (HMAC-SHA512 verified via x-paystack-signature).
	se.Router.POST("/api/dev-plaza/webhooks/paystack", func(e *core.RequestEvent) error {
		if ps == nil {
			return e.NoContent(http.StatusOK)
		}
		body, err := io.ReadAll(e.Request.Body)
		if err != nil {
			return e.BadRequestError("Failed to read webhook body.", nil)
		}
		sig := e.Request.Header.Get("x-paystack-signature")
		if !ps.VerifySignature(body, sig) {
			return e.UnauthorizedError("Invalid webhook signature.", nil)
		}

		var event struct {
			Event string `json:"event"`
			Data  struct {
				Reference string         `json:"reference"`
				Status    string         `json:"status"`
				Amount    int            `json:"amount"`
				Currency  string         `json:"currency"`
				Metadata  map[string]any `json:"metadata"`
			} `json:"data"`
		}
		if err := json.Unmarshal(body, &event); err != nil {
			return e.BadRequestError("Invalid webhook JSON.", nil)
		}
		if event.Event == "charge.success" && event.Data.Status == "success" {
			_, _ = fulfillPaystackTransaction(app, paystack.VerifyResponse{
				Status:    event.Data.Status,
				Reference: event.Data.Reference,
				Amount:    event.Data.Amount,
				Currency:  event.Data.Currency,
				Metadata:  event.Data.Metadata,
			})
		}
		return e.JSON(http.StatusOK, map[string]any{"received": true})
	})

	// Cancel subscription (benefits stay until period end / grace)
	se.Router.POST("/api/dev-plaza/billing/cancel", func(e *core.RequestEvent) error {
		e.Auth.Set("planStatus", "canceled")
		if err := app.Save(e.Auth); err != nil {
			return e.InternalServerError("Failed to cancel subscription.", err)
		}
		recordBillingEvent(app, e.Auth.Id, "subscription", e.Auth.GetString("plan"), 0, "canceled", "Subscription canceled by seller")
		createNotification(app, e.Auth.Id, "billing", "Subscription canceled", "Your current benefits continue until the end of the billing period.", "/dashboard/billing")
		return e.JSON(http.StatusOK, map[string]any{"planStatus": "canceled"})
	}).Bind(apis.RequireAuth("users"))

	// Simulate failed renewal payment -> enters 7-day grace period
	se.Router.POST("/api/dev-plaza/billing/simulate-failed-renewal", func(e *core.RequestEvent) error {
		if e.Auth.GetString("plan") == "" || e.Auth.GetString("plan") == "free" {
			return e.BadRequestError("Only paid plans can enter a renewal grace period.", nil)
		}
		graceEnd := time.Now().AddDate(0, 0, 7)
		e.Auth.Set("planStatus", "grace")
		e.Auth.Set("planPeriodEnd", graceEnd)
		if err := app.Save(e.Auth); err != nil {
			return e.InternalServerError("Failed to update billing status.", err)
		}
		spec := plans.GetFromApp(app, e.Auth.GetString("plan"))
		recordBillingEvent(app, e.Auth.Id, "subscription", spec.ID, spec.MonthlyPriceNGN, "failed", "Renewal payment failed — 7-day grace period started")
		createNotification(app, e.Auth.Id, "billing", "Renewal payment failed", "You have a 7-day grace period before your account drops to Free entitlements.", "/dashboard/billing")
		return e.JSON(http.StatusOK, map[string]any{
			"planStatus":    "grace",
			"planPeriodEnd": graceEnd.Format(time.RFC3339),
		})
	}).Bind(apis.RequireAuth("users"))
}

func applySubscription(app core.App, user *core.Record, spec plans.Spec, billingStatus, note, ref string) int {
	user.Set("plan", spec.ID)
	user.Set("planStatus", "active")
	user.Set("planPeriodEnd", time.Now().AddDate(0, 1, 0))
	if spec.MonthlyCredits > 0 {
		user.Set("boostCredits", spec.MonthlyCredits)
	}
	_ = app.Save(user)

	if spec.MonthlyPriceNGN > 0 {
		if ref != "" {
			markBillingEventPaid(app, ref, fmt.Sprintf("Subscribed to %s plan via Paystack", spec.Name))
		} else {
			recordBillingEvent(app, user.Id, "subscription", spec.ID, spec.MonthlyPriceNGN, billingStatus, note)
		}
	}
	createNotification(app, user.Id, "billing", fmt.Sprintf("%s plan active", spec.Name), fmt.Sprintf("Your account now has %s entitlements (%d active listings, %d boost credits).", spec.Name, spec.ActiveLimit, spec.MonthlyCredits), "/dashboard/billing")
	return pauseExcessListings(app, user.Id, spec.ActiveLimit)
}

func fulfillPaystackTransaction(app core.App, vr paystack.VerifyResponse) (map[string]any, error) {
	// Idempotency: if billing_events record for this reference is already paid, return success.
	if ev, err := app.FindFirstRecordByFilter("billing_events", "reference = {:ref}", map[string]any{"ref": vr.Reference}); err == nil {
		if ev.GetString("status") == "paid" {
			return map[string]any{"verified": true, "alreadyProcessed": true, "kind": ev.GetString("kind")}, nil
		}
	}

	meta := vr.Metadata
	kind, _ := meta["kind"].(string)
	userID, _ := meta["userId"].(string)
	if userID == "" {
		return nil, fmt.Errorf("missing user metadata on transaction")
	}
	user, err := app.FindRecordById("users", userID)
	if err != nil {
		return nil, fmt.Errorf("user not found for transaction")
	}

	switch kind {
	case "subscription":
		planID, _ := meta["plan"].(string)
		spec, ok := plans.FindBySlug(app, planID)
		if !ok {
			return nil, fmt.Errorf("unknown plan in transaction metadata")
		}
		paused := applySubscription(app, user, spec, "paid", "", vr.Reference)
		return map[string]any{"verified": true, "kind": "subscription", "plan": spec.ID, "pausedListings": paused}, nil

	case "boost":
		listingID, _ := meta["listingId"].(string)
		days := intFromAny(meta["days"])
		if days != 7 && days != 14 && days != 30 {
			days = 7
		}
		rec, err := app.FindRecordById("listings", listingID)
		if err != nil {
			return nil, fmt.Errorf("listing not found for boost transaction")
		}
		applyBoostRecord(app, rec, user, days, "purchase", vr.Amount/100)
		markBillingEventPaid(app, vr.Reference, fmt.Sprintf("Paid %d-day boost for %s via Paystack", days, rec.GetString("title")))
		return map[string]any{"verified": true, "kind": "boost", "listingId": listingID, "days": days}, nil

	case "verification":
		appID, _ := meta["applicationId"].(string)
		tier := intFromAny(meta["tier"])
		if va, err := app.FindRecordById("verification_applications", appID); err == nil {
			va.Set("feePaid", true)
			_ = app.Save(va)
		}
		markBillingEventPaid(app, vr.Reference, fmt.Sprintf("Tier %d verification fee paid via Paystack", tier))
		createNotification(app, user.Id, "verification", fmt.Sprintf("Tier %d payment received", tier), "Your verification application is now in the review queue.", "/dashboard/verification")
		return map[string]any{"verified": true, "kind": "verification", "tier": tier}, nil

	default:
		return nil, fmt.Errorf("unknown transaction kind %q", kind)
	}
}

func intFromAny(v any) int {
	switch n := v.(type) {
	case float64:
		return int(n)
	case int:
		return n
	default:
		return 0
	}
}

const pendingCheckoutTTL = 30 * time.Minute

// checkDuplicatePendingCheckout prevents paying twice for the same item while an
// earlier Paystack checkout is still pending and unexpired. If the prior
// reference already succeeded on Paystack, it fulfills it immediately and
// returns a 409-friendly error; if it failed/abandoned or expired, it marks it
// failed and allows a fresh checkout.
func checkDuplicatePendingCheckout(app core.App, ps *paystack.Client, userID, kind, planKey string) (blocked bool, msg string) {
	ev, err := app.FindFirstRecordByFilter(
		"billing_events",
		"user = {:user} && kind = {:kind} && plan = {:plan} && status = 'pending'",
		map[string]any{"user": userID, "kind": kind, "plan": planKey},
	)
	if err != nil || ev == nil {
		return false, ""
	}

	ref := ev.GetString("reference")
	created := ev.GetDateTime("created").Time()
	if ps != nil && ref != "" {
		if vr, verifyErr := ps.Verify(context.Background(), ref); verifyErr == nil {
			switch vr.Status {
			case "success":
				if _, fulfillErr := fulfillPaystackTransaction(app, vr); fulfillErr == nil {
					return true, "Your previous payment has already succeeded and been applied. Refresh the page to see your updated status."
				}
			case "failed", "abandoned":
				ev.Set("status", "failed")
				ev.Set("note", strings.TrimSpace(ev.GetString("note"))+" ("+vr.Status+")")
				_ = app.Save(ev)
				return false, ""
			}
		}
	}

	if !created.IsZero() && time.Since(created) >= pendingCheckoutTTL {
		ev.Set("status", "failed")
		ev.Set("note", strings.TrimSpace(ev.GetString("note"))+" (expired)")
		_ = app.Save(ev)
		return false, ""
	}

	remaining := int(time.Until(created.Add(pendingCheckoutTTL)).Minutes()) + 1
	if remaining < 1 {
		remaining = 1
	}
	return true, fmt.Sprintf("A payment for this item is already pending (%s). Complete or verify it first, or try again in ~%d min.", ref, remaining)
}

func markBillingEventPaid(app core.App, ref, note string) {
	ev, err := app.FindFirstRecordByFilter("billing_events", "reference = {:ref}", map[string]any{"ref": ref})
	if err != nil {
		return
	}
	ev.Set("status", "paid")
	if note != "" {
		ev.Set("note", note)
	}
	_ = app.Save(ev)
}

func recordBillingEvent(app core.App, userID, kind, plan string, amount int, status, note string) {
	recordBillingEventWithRef(app, userID, kind, plan, amount, status, "DP-"+security.RandomString(10), note)
}

func recordBillingEventWithRef(app core.App, userID, kind, plan string, amount int, status, ref, note string) {
	col, err := app.FindCollectionByNameOrId("billing_events")
	if err != nil {
		return
	}
	ev := core.NewRecord(col)
	ev.Set("user", userID)
	ev.Set("kind", kind)
	ev.Set("plan", plan)
	ev.Set("amount", amount)
	ev.Set("currency", "NGN")
	ev.Set("status", status)
	ev.Set("reference", ref)
	ev.Set("note", note)
	_ = app.Save(ev)
}

func pauseExcessListings(app core.App, sellerID string, cap int) int {
	active, err := app.FindRecordsByFilter(
		"listings",
		"seller = {:seller} && status = 'active'",
		"-created",
		200,
		0,
		map[string]any{"seller": sellerID},
	)
	if err != nil || len(active) <= cap {
		return 0
	}
	paused := 0
	for _, rec := range active[cap:] {
		rec.Set("status", "paused")
		if err := app.SaveNoValidate(rec); err == nil {
			paused++
		}
	}
	return paused
}
