package api

import (
	"fmt"
	"net/http"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"

	"dev_plaza/backend/internal/plans"
)

// RegisterVerificationRoutes handles Tier 1/2 verification applications and
// per-listing badge applications (Ownership, Build, Demo).
func RegisterVerificationRoutes(se *core.ServeEvent, app core.App) {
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
		if payload.Tier == 1 && payload.WorkLink == "" {
			return e.BadRequestError("Provide at least one public work link (GitHub, portfolio, etc.).", nil)
		}
		if payload.Tier == 2 && (payload.BusinessName == "" || payload.RegistrationNumber == "") {
			return e.BadRequestError("Provide business name and registration number for Tier 2.", nil)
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
		rec.Set("feePaid", true) // dev-mode fee capture
		if err := app.Save(rec); err != nil {
			return e.BadRequestError(err.Error(), nil)
		}

		recordBillingEvent(app, e.Auth.Id, "verification", fmt.Sprintf("tier-%d", payload.Tier), fee, "paid", fmt.Sprintf("Tier %d verification application fee (dev checkout)", payload.Tier))
		createNotification(app, e.Auth.Id, "verification", fmt.Sprintf("Tier %d application submitted", payload.Tier), "Our team will review your application and update you shortly.", "/dashboard/verification")

		return e.JSON(http.StatusOK, map[string]any{
			"id":      rec.Id,
			"status":  "pending",
			"feePaid": fee,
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
