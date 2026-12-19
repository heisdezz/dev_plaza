package api

import (
	"fmt"
	"net/http"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/security"

	"dev_plaza/backend/internal/plans"
)

// RegisterBillingRoutes exposes Dev Plaza's own fee billing endpoints
// (subscriptions, cancellations, failed-renewal grace simulation).
// Strictly separate from buyer-seller transactions.
func RegisterBillingRoutes(se *core.ServeEvent, app core.App) {
	se.Router.GET("/api/dev-plaza/plans", func(e *core.RequestEvent) error {
		return e.JSON(http.StatusOK, map[string]any{
			"plans": []plans.Spec{plans.All["free"], plans.All["pro"], plans.All["studio"]},
			"boostPrices": map[string]int{
				"7":  plans.BoostPriceNGN(7),
				"14": plans.BoostPriceNGN(14),
				"30": plans.BoostPriceNGN(30),
			},
			"verificationFees": map[string]int{
				"1": plans.VerificationFeeNGN(1),
				"2": plans.VerificationFeeNGN(2),
			},
		})
	})

	// Subscribe or upgrade/downgrade plan (dev-mode instant checkout)
	se.Router.POST("/api/dev-plaza/billing/subscribe", func(e *core.RequestEvent) error {
		var payload struct {
			Plan string `json:"plan"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		spec, ok := plans.All[payload.Plan]
		if !ok {
			return e.BadRequestError("Unknown plan.", nil)
		}
		if e.Auth.GetInt("verificationTier") < spec.RequiredTier {
			return e.ForbiddenError(
				fmt.Sprintf("Tier %d verification is required for the %s plan.", spec.RequiredTier, spec.Name),
				nil,
			)
		}

		e.Auth.Set("plan", spec.ID)
		e.Auth.Set("planStatus", "active")
		e.Auth.Set("planPeriodEnd", time.Now().AddDate(0, 1, 0))
		if spec.MonthlyCredits > 0 {
			e.Auth.Set("boostCredits", spec.MonthlyCredits)
		}
		if err := app.Save(e.Auth); err != nil {
			return e.InternalServerError("Failed to update subscription.", err)
		}

		if spec.MonthlyPriceNGN > 0 {
			recordBillingEvent(app, e.Auth.Id, "subscription", spec.ID, spec.MonthlyPriceNGN, "paid", fmt.Sprintf("Subscribed to %s plan (dev checkout)", spec.Name))
		}
		createNotification(app, e.Auth.Id, "billing", fmt.Sprintf("%s plan active", spec.Name), fmt.Sprintf("Your account now has %s entitlements (%d active listings, %d boost credits).", spec.Name, spec.ActiveLimit, spec.MonthlyCredits), "/dashboard/billing")

		// Pause excess active listings if downgrading below active count.
		paused := pauseExcessListings(app, e.Auth.Id, spec.ActiveLimit)

		return e.JSON(http.StatusOK, map[string]any{
			"plan":           spec.ID,
			"planStatus":     "active",
			"boostCredits":   e.Auth.GetInt("boostCredits"),
			"pausedListings": paused,
		})
	}).Bind(apis.RequireAuth("users"))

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
		spec := plans.Get(e.Auth.GetString("plan"))
		recordBillingEvent(app, e.Auth.Id, "subscription", spec.ID, spec.MonthlyPriceNGN, "failed", "Renewal payment failed — 7-day grace period started")
		createNotification(app, e.Auth.Id, "billing", "Renewal payment failed", "You have a 7-day grace period before your account drops to Free entitlements.", "/dashboard/billing")
		return e.JSON(http.StatusOK, map[string]any{
			"planStatus":    "grace",
			"planPeriodEnd": graceEnd.Format(time.RFC3339),
		})
	}).Bind(apis.RequireAuth("users"))
}

func recordBillingEvent(app core.App, userID, kind, plan string, amount int, status, note string) {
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
	ev.Set("reference", "DP-"+security.RandomString(10))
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
