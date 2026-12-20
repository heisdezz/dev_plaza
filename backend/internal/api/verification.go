package api

import (
	"context"
	"fmt"
	"net/http"
	"strings"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/security"

	"dev_plaza/backend/internal/paystack"
	"dev_plaza/backend/internal/plans"
)

// RegisterVerificationRoutes handles Tier 1/2 verification applications and
// per-listing badge applications (Ownership, Build, Demo).
func RegisterVerificationRoutes(se *core.ServeEvent, app core.App, ps *paystack.Client, frontendURL string) {
	callbackURL := strings.TrimRight(frontendURL, "/") + "/dashboard/billing/callback"

	se.Router.POST("/api/dev-plaza/verification/apply", func(e *core.RequestEvent) error {
		var payload struct {
			Tier               int    `json:"tier"`
			WorkLink           string `json:"workLink"`
			BusinessName       string `json:"businessName"`
			RegistrationNumber string `json:"registrationNumber"`
			DocumentNote       string `json:"documentNote"`
			Notes              string `json:"notes"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if payload.Tier != 1 && payload.Tier != 2 {
			return e.BadRequestError("Select Tier 1 (Verified Developer) or Tier 2 (Verified Business).", nil)
		}
		if e.Auth.GetInt("verificationTier") >= payload.Tier {
			return e.BadRequestError(fmt.Sprintf("Your account already has Tier %d verification.", payload.Tier), nil)
		}
		if payload.Tier == 1 && payload.WorkLink == "" {
			return e.BadRequestError("Provide at least one public work link (GitHub, portfolio, etc.).", nil)
		}
		if payload.Tier == 2 && (payload.BusinessName == "" || payload.RegistrationNumber == "") {
			return e.BadRequestError("Provide business name and registration number for Tier 2.", nil)
		}

		if existing, err := app.FindFirstRecordByFilter(
			"verification_applications",
			"user = {:user} && tier = {:tier} && status = 'pending'",
			map[string]any{"user": e.Auth.Id, "tier": payload.Tier},
		); err == nil && existing != nil {
			if existing.GetBool("feePaid") {
				return e.JSON(http.StatusConflict, map[string]any{
					"message": fmt.Sprintf("You already have a Tier %d verification application under review.", payload.Tier),
				})
			}
			// Reuse the existing unpaid pending application instead of creating duplicates.
			existing.Set("workLink", payload.WorkLink)
			existing.Set("businessName", payload.BusinessName)
			existing.Set("registrationNumber", payload.RegistrationNumber)
			existing.Set("documentNote", payload.DocumentNote)
			existing.Set("notes", payload.Notes)
			if err := app.Save(existing); err != nil {
				return e.BadRequestError(err.Error(), nil)
			}
			fee := plans.VerificationFeeNGN(payload.Tier)
			if ps != nil && fee > 0 {
				planKey := fmt.Sprintf("tier-%d", payload.Tier)
				if blocked, msg := checkDuplicatePendingCheckout(app, ps, e.Auth.Id, "verification", planKey); blocked {
					return e.JSON(http.StatusConflict, map[string]any{"message": msg})
				}
				ref := "DP-VER-" + security.RandomString(12)
				initRes, err := ps.Initialize(context.Background(), paystack.InitRequest{
					Email:       e.Auth.Email(),
					AmountNGN:   fee,
					Reference:   ref,
					CallbackURL: callbackURL,
					Metadata: map[string]any{
						"kind":          "verification",
						"userId":        e.Auth.Id,
						"applicationId": existing.Id,
						"tier":          payload.Tier,
					},
				})
				if err != nil {
					return e.BadRequestError("Paystack error: "+err.Error(), nil)
				}
				recordBillingEventWithRef(app, e.Auth.Id, "verification", planKey, fee, "pending", ref, fmt.Sprintf("Pending Tier %d verification fee", payload.Tier))
				return e.JSON(http.StatusOK, map[string]any{
					"mode":             "paystack",
					"id":               existing.Id,
					"authorizationUrl": initRes.AuthorizationURL,
					"reference":        initRes.Reference,
				})
			}
		}

		col, err := app.FindCollectionByNameOrId("verification_applications")
		if err != nil {
			return e.InternalServerError("Verification unavailable.", err)
		}
		fee := plans.VerificationFeeNGN(payload.Tier)

		rec := core.NewRecord(col)
		rec.Set("user", e.Auth.Id)
		rec.Set("tier", payload.Tier)
		rec.Set("status", "pending")
		rec.Set("workLink", payload.WorkLink)
		rec.Set("businessName", payload.BusinessName)
		rec.Set("registrationNumber", payload.RegistrationNumber)
		rec.Set("documentNote", payload.DocumentNote)
		rec.Set("notes", payload.Notes)
		rec.Set("feePaid", ps == nil) // paid after Paystack callback when enabled
		if err := app.Save(rec); err != nil {
			return e.BadRequestError(err.Error(), nil)
		}

		if ps != nil && fee > 0 {
			planKey := fmt.Sprintf("tier-%d", payload.Tier)
			if blocked, msg := checkDuplicatePendingCheckout(app, ps, e.Auth.Id, "verification", planKey); blocked {
				return e.JSON(http.StatusConflict, map[string]any{"message": msg})
			}
			ref := "DP-VER-" + security.RandomString(12)
			initRes, err := ps.Initialize(context.Background(), paystack.InitRequest{
				Email:       e.Auth.Email(),
				AmountNGN:   fee,
				Reference:   ref,
				CallbackURL: callbackURL,
				Metadata: map[string]any{
					"kind":          "verification",
					"userId":        e.Auth.Id,
					"applicationId": rec.Id,
					"tier":          payload.Tier,
				},
			})
			if err != nil {
				return e.BadRequestError("Paystack error: "+err.Error(), nil)
			}
			recordBillingEventWithRef(app, e.Auth.Id, "verification", planKey, fee, "pending", ref, fmt.Sprintf("Pending Tier %d verification fee", payload.Tier))
			return e.JSON(http.StatusOK, map[string]any{
				"mode":             "paystack",
				"id":               rec.Id,
				"authorizationUrl": initRes.AuthorizationURL,
				"reference":        initRes.Reference,
			})
		}

		recordBillingEvent(app, e.Auth.Id, "verification", fmt.Sprintf("tier-%d", payload.Tier), fee, "paid", fmt.Sprintf("Tier %d verification application fee (dev checkout)", payload.Tier))
		createNotification(app, e.Auth.Id, "verification", fmt.Sprintf("Tier %d application submitted", payload.Tier), "Our team will review your application and update you shortly.", "/dashboard/verification")

		return e.JSON(http.StatusOK, map[string]any{
			"mode":    "instant",
			"id":      rec.Id,
			"status":  "pending",
			"feePaid": fee,
		})
	}).Bind(apis.RequireAuth("users"))

	se.Router.POST("/api/dev-plaza/verification/{id}/pay", func(e *core.RequestEvent) error {
		if ps == nil {
			return e.BadRequestError("Paystack is not configured.", nil)
		}
		id := e.Request.PathValue("id")
		rec, err := app.FindRecordById("verification_applications", id)
		if err != nil {
			return e.NotFoundError("Verification application not found.", nil)
		}
		if rec.GetString("user") != e.Auth.Id {
			return e.ForbiddenError("You do not own this application.", nil)
		}
		if rec.GetString("status") != "pending" {
			return e.BadRequestError("Only pending applications can be paid.", nil)
		}
		if rec.GetBool("feePaid") {
			return e.BadRequestError("This application fee has already been paid.", nil)
		}
		tier := rec.GetInt("tier")
		fee := plans.VerificationFeeNGN(tier)
		if fee <= 0 {
			return e.BadRequestError("No fee is due for this application.", nil)
		}
		planKey := fmt.Sprintf("tier-%d", tier)
		if blocked, msg := checkDuplicatePendingCheckout(app, ps, e.Auth.Id, "verification", planKey); blocked {
			return e.JSON(http.StatusConflict, map[string]any{"message": msg})
		}
		ref := "DP-VER-" + security.RandomString(12)
		initRes, err := ps.Initialize(context.Background(), paystack.InitRequest{
			Email:       e.Auth.Email(),
			AmountNGN:   fee,
			Reference:   ref,
			CallbackURL: callbackURL,
			Metadata: map[string]any{
				"kind":          "verification",
				"userId":        e.Auth.Id,
				"applicationId": rec.Id,
				"tier":          tier,
			},
		})
		if err != nil {
			return e.BadRequestError("Paystack error: "+err.Error(), nil)
		}
		recordBillingEventWithRef(app, e.Auth.Id, "verification", planKey, fee, "pending", ref, fmt.Sprintf("Pending Tier %d verification fee", tier))
		return e.JSON(http.StatusOK, map[string]any{
			"mode":             "paystack",
			"id":               rec.Id,
			"authorizationUrl": initRes.AuthorizationURL,
			"reference":        initRes.Reference,
		})
	}).Bind(apis.RequireAuth("users"))

	se.Router.POST("/api/dev-plaza/badges/apply", func(e *core.RequestEvent) error {
		var payload struct {
			ListingID   string `json:"listingId"`
			Badge       string `json:"badge"`
			EvidenceURL string `json:"evidenceUrl"`
			Notes       string `json:"notes"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if payload.Badge != "ownership" && payload.Badge != "build" && payload.Badge != "demo" {
			return e.BadRequestError("Badge must be ownership, build, or demo.", nil)
		}
		listing, err := app.FindRecordById("listings", payload.ListingID)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		if listing.GetString("seller") != e.Auth.Id {
			return e.ForbiddenError("You do not own this listing.", nil)
		}

		col, err := app.FindCollectionByNameOrId("badge_applications")
		if err != nil {
			return e.InternalServerError("Badge applications unavailable.", err)
		}
		rec := core.NewRecord(col)
		rec.Set("listing", listing.Id)
		rec.Set("applicant", e.Auth.Id)
		rec.Set("badge", payload.Badge)
		rec.Set("status", "pending")
		rec.Set("evidenceUrl", payload.EvidenceURL)
		rec.Set("notes", payload.Notes)
		if err := app.Save(rec); err != nil {
			return e.BadRequestError(err.Error(), nil)
		}
		createNotification(app, e.Auth.Id, "badge", "Badge check requested", fmt.Sprintf("Your %s check for %q is in the review queue.", payload.Badge, listing.GetString("title")), "/dashboard")
		return e.JSON(http.StatusOK, map[string]any{"id": rec.Id, "status": "pending"})
	}).Bind(apis.RequireAuth("users"))
}
