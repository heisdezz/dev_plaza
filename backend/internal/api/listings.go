package api

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/pocketbase/pocketbase/apis"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/security"
	validation "github.com/pocketbase/ozzo-validation/v4"

	"dev_plaza/backend/internal/paystack"
	"dev_plaza/backend/internal/plans"
)

var prohibitedKeywords = []string{
	"cracked", "nulled", "leaked source", "malware", "spyware",
	"phishing kit", "credential dump", "keylogger", "ransomware", "stealer",
}

var blockedShorteners = []string{
	"bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "rb.gy", "is.gd", "shorturl.at",
}

// RegisterListingHooks attaches automated submission checks, lifecycle rules,
// and entitlement enforcement to listings create/update requests.
func RegisterListingHooks(app core.App) {
	app.OnRecordValidate("listings").BindFunc(func(e *core.RecordEvent) error {
		rec := e.Record
		status := rec.GetString("status")
		if status == "" {
			status = "draft"
			rec.Set("status", status)
		}

		// Payment link safety rules: HTTPS only, no URL shorteners.
		if payLink := strings.TrimSpace(rec.GetString("paymentLink")); payLink != "" {
			u, err := url.Parse(payLink)
			if err != nil || strings.ToLower(u.Scheme) != "https" || u.Host == "" {
				return validation.Errors{
					"paymentLink": validation.NewError("invalid_url", "Payment link must be a valid HTTPS URL."),
				}
			}
			host := strings.ToLower(u.Hostname())
			for _, short := range blockedShorteners {
				if host == short || strings.HasSuffix(host, "."+short) {
					return validation.Errors{
						"paymentLink": validation.NewError("shortener_blocked", fmt.Sprintf("URL shorteners (%s) are not allowed for payment links.", short)),
					}
				}
			}
		}

		// Automated keyword screening when leaving draft.
		if status == "active" || status == "in_review" {
			haystack := strings.ToLower(strings.Join([]string{
				rec.GetString("title"),
				rec.GetString("summary"),
				rec.GetString("description"),
			}, " "))
			var notes []string
			for _, kw := range prohibitedKeywords {
				if strings.Contains(haystack, kw) {
					notes = append(notes, fmt.Sprintf("Flagged keyword: %q", kw))
				}
			}

			// Duplicate title check for same seller
			if sellerID := rec.GetString("seller"); sellerID != "" && rec.GetString("title") != "" {
				dupes, err := app.FindRecordsByFilter(
					"listings",
					"seller = {:seller} && title = {:title} && id != {:id} && status != 'removed'",
					"",
					1,
					0,
					map[string]any{
						"seller": sellerID,
						"title":  rec.GetString("title"),
						"id":     rec.Id,
					},
				)
				if err == nil && len(dupes) > 0 {
					notes = append(notes, "Possible duplicate title for this seller")
				}
			}

			if len(notes) > 0 {
				rec.Set("flaggedReason", strings.Join(notes, "; "))
				rec.Set("autoCheckNotes", strings.Join(notes, "; "))
				if status == "active" {
					rec.Set("status", "in_review")
					status = "in_review"
				}
			} else if rec.GetString("flaggedReason") != "" && rec.GetString("autoCheckNotes") != "" {
				rec.Set("autoCheckNotes", "Automated checks passed")
			}

			// Exclusive/full-transfer sales require Ownership Check before going live.
			if status == "active" && rec.GetString("saleModel") == "exclusive" {
				if !hasListingBadge(rec, "ownership") {
					rec.Set("status", "in_review")
					status = "in_review"
					existing := rec.GetString("flaggedReason")
					note := "Exclusive sales require Ownership Check before going live"
					if existing == "" {
						rec.Set("flaggedReason", note)
					} else if !strings.Contains(existing, note) {
						rec.Set("flaggedReason", existing+"; "+note)
					}
				}
			}

			// Enforce seller active + in-review listing cap (Free: 2, Pro: 15, Studio: 50)
			// and stamp expiry window when active.
			seller, err := app.FindRecordById("users", rec.GetString("seller"))
			if err == nil {
				if seller.GetBool("suspended") {
					return validation.Errors{
						"status": validation.NewError("account_suspended", "Your account is suspended and cannot publish listings."),
					}
				}
				spec := plans.GetFromApp(app, seller.GetString("plan"))
				countedListings, err := app.FindRecordsByFilter(
					"listings",
					"seller = {:seller} && (status = 'active' || status = 'in_review') && id != {:id}",
					"",
					spec.ActiveLimit+1,
					0,
					map[string]any{
						"seller": seller.Id,
						"id":     rec.Id,
					},
				)
				if err == nil && len(countedListings) >= spec.ActiveLimit {
					return validation.Errors{
						"status": validation.NewError(
							"plan_limit_reached",
							fmt.Sprintf("Your %s plan allows up to %d active/in-review listings. Pause or delete one, or upgrade your plan to publish more.", spec.Name, spec.ActiveLimit),
						),
					}
				}
				if status == "active" && rec.GetDateTime("expiresAt").IsZero() {
					rec.Set("expiresAt", time.Now().AddDate(0, 0, spec.ExpiryDays))
				}
			}
		}

		if status == "sold" && rec.GetDateTime("soldAt").IsZero() {
			rec.Set("soldAt", time.Now())
		}

		return e.Next()
	})
}

// RegisterListingRoutes registers view tracking, outbound checkout redirect,
// renewal, and boost endpoints.
func RegisterListingRoutes(se *core.ServeEvent, app core.App, ps *paystack.Client, frontendURL string) {
	callbackURL := strings.TrimRight(frontendURL, "/") + "/dashboard/billing/callback"
	// Increment view & unique view count
	se.Router.POST("/api/dev-plaza/listings/{id}/view", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		if rec.GetString("status") != "active" && (e.Auth == nil || e.Auth.Id != rec.GetString("seller")) {
			return e.NotFoundError("Listing not found.", nil)
		}
		views := rec.GetInt("views") + 1
		rec.Set("views", views)
		unique := rec.GetInt("uniqueViews")
		if e.Request.Header.Get("X-Unique-View") == "1" {
			unique++
			rec.Set("uniqueViews", unique)
		}
		if err := app.SaveNoValidate(rec); err != nil {
			return e.InternalServerError("Failed to record view.", err)
		}
		return e.JSON(http.StatusOK, map[string]any{
			"views":       views,
			"uniqueViews": unique,
		})
	})

	// Outbound payment-link tracking redirect (NEVER records payment details)
	se.Router.POST("/api/dev-plaza/listings/{id}/outbound", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		if rec.GetString("status") != "active" {
			return e.BadRequestError("Listing is not active.", nil)
		}
		if rec.GetBool("paymentLinkDisabled") {
			return e.ForbiddenError("This seller's payment link has been disabled for safety review.", nil)
		}
		payLink := strings.TrimSpace(rec.GetString("paymentLink"))
		if payLink == "" {
			return e.BadRequestError("This listing has no external payment link.", nil)
		}
		u, err := url.Parse(payLink)
		if err != nil || strings.ToLower(u.Scheme) != "https" || u.Host == "" {
			return e.BadRequestError("Invalid destination payment link.", nil)
		}

		clicksCol, err := app.FindCollectionByNameOrId("outbound_clicks")
		if err != nil {
			return e.InternalServerError("Outbound tracking unavailable.", err)
		}
		click := core.NewRecord(clicksCol)
		click.Set("listing", rec.Id)
		if e.Auth != nil {
			click.Set("buyer", e.Auth.Id)
		}
		click.Set("destinationDomain", u.Hostname())
		click.Set("destinationUrl", payLink)
		if err := app.Save(click); err != nil {
			return e.InternalServerError("Failed to log outbound click.", err)
		}

		rec.Set("outboundClicks", rec.GetInt("outboundClicks")+1)
		_ = app.SaveNoValidate(rec)

		return e.JSON(http.StatusOK, map[string]any{
			"redirectUrl":       payLink,
			"destinationDomain": u.Hostname(),
			"outboundClicks":    rec.GetInt("outboundClicks"),
		})
	})

	// Renew an active/expired listing free within plan active cap
	se.Router.POST("/api/dev-plaza/listings/{id}/renew", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		if rec.GetString("seller") != e.Auth.Id {
			return e.ForbiddenError("You do not own this listing.", nil)
		}
		if rec.GetString("status") == "removed" {
			return e.BadRequestError("Removed listings cannot be renewed.", nil)
		}
		spec := plans.GetFromApp(app, e.Auth.GetString("plan"))
		rec.Set("status", "active")
		rec.Set("expiresAt", time.Now().AddDate(0, 0, spec.ExpiryDays))
		if err := app.Save(rec); err != nil {
			return e.BadRequestError(err.Error(), nil)
		}
		return e.JSON(http.StatusOK, map[string]any{
			"status":    rec.GetString("status"),
			"expiresAt": rec.GetDateTime("expiresAt").String(),
		})
	}).Bind(apis.RequireAuth("users"))

	// Apply a boost (7, 14, or 30 days) using a monthly credit or dev-mode purchase
	se.Router.POST("/api/dev-plaza/listings/{id}/boost", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Days   int    `json:"days"`
			Source string `json:"source"` // "credit" or "purchase"
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if payload.Days != 7 && payload.Days != 14 && payload.Days != 30 {
			return e.BadRequestError("Boost duration must be 7, 14, or 30 days.", nil)
		}
		if payload.Source == "" {
			payload.Source = "credit"
		}

		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		if rec.GetString("seller") != e.Auth.Id {
			return e.ForbiddenError("You do not own this listing.", nil)
		}
		if rec.GetString("status") != "active" {
			return e.BadRequestError("Only active listings can be boosted.", nil)
		}

		if payload.Source == "credit" {
			credits := e.Auth.GetInt("boostCredits")
			if credits <= 0 {
				return e.BadRequestError("You have no boost credits left. Upgrade your plan or purchase a boost.", nil)
			}
			e.Auth.Set("boostCredits", credits-1)
			if err := app.Save(e.Auth); err != nil {
				return e.InternalServerError("Failed to deduct boost credit.", err)
			}
			endsAt := applyBoostRecord(app, rec, e.Auth, payload.Days, "credit", 0)
			return e.JSON(http.StatusOK, map[string]any{
				"mode":           "instant",
				"isBoosted":      true,
				"boostExpiresAt": endsAt.Format(time.RFC3339),
				"boostCredits":   e.Auth.GetInt("boostCredits"),
				"amountPaid":     0,
			})
		}

		if e.Auth.GetInt("verificationTier") < 1 {
			return e.ForbiddenError("Tier 1 (Verified Developer) is required to buy a boost.", nil)
		}
		amount := plans.BoostPriceNGN(payload.Days)
		if ps != nil {
			planKey := fmt.Sprintf("%s:%d", rec.Id, payload.Days)
			if blocked, msg := checkDuplicatePendingCheckout(app, ps, e.Auth.Id, "boost", planKey); blocked {
				return e.JSON(http.StatusConflict, map[string]any{"message": msg})
			}
			ref := "DP-BST-" + security.RandomString(12)
			initRes, err := ps.Initialize(context.Background(), paystack.InitRequest{
				Email:       e.Auth.Email(),
				AmountNGN:   amount,
				Reference:   ref,
				CallbackURL: callbackURL,
				Metadata: map[string]any{
					"kind":      "boost",
					"userId":    e.Auth.Id,
					"listingId": rec.Id,
					"days":      payload.Days,
				},
			})
			if err != nil {
				return e.BadRequestError("Paystack error: "+err.Error(), nil)
			}
			recordBillingEventWithRef(app, e.Auth.Id, "boost", planKey, amount, "pending", ref, fmt.Sprintf("Pending %d-day boost for %s", payload.Days, rec.GetString("title")))
			return e.JSON(http.StatusOK, map[string]any{
				"mode":             "paystack",
				"authorizationUrl": initRes.AuthorizationURL,
				"reference":        initRes.Reference,
			})
		}

		endsAt := applyBoostRecord(app, rec, e.Auth, payload.Days, "purchase", amount)
		recordBillingEvent(app, e.Auth.Id, "boost", "", amount, "paid", fmt.Sprintf("Boost %d days for %s", payload.Days, rec.GetString("title")))
		return e.JSON(http.StatusOK, map[string]any{
			"mode":           "instant",
			"isBoosted":      true,
			"boostExpiresAt": endsAt.Format(time.RFC3339),
			"boostCredits":   e.Auth.GetInt("boostCredits"),
			"amountPaid":     amount,
		})
	}).Bind(apis.RequireAuth("users"))
}

func applyBoostRecord(app core.App, rec, user *core.Record, days int, source string, amount int) time.Time {
	now := time.Now()
	endsAt := now.AddDate(0, 0, days)
	rec.Set("isBoosted", true)
	rec.Set("boostExpiresAt", endsAt)
	rec.Set("sponsoredLabel", "sponsored")
	_ = app.SaveNoValidate(rec)

	if boostsCol, err := app.FindCollectionByNameOrId("boosts"); err == nil {
		b := core.NewRecord(boostsCol)
		b.Set("listing", rec.Id)
		b.Set("user", user.Id)
		b.Set("days", days)
		b.Set("source", source)
		b.Set("status", "active")
		b.Set("startsAt", now)
		b.Set("endsAt", endsAt)
		b.Set("amountPaid", amount)
		_ = app.Save(b)
	}
	createNotification(app, user.Id, "boost", "Listing boosted", fmt.Sprintf("%q is now sponsored for %d days.", rec.GetString("title"), days), "/dashboard")
	return endsAt
}

func hasListingBadge(rec *core.Record, badge string) bool {
	var badges []string
	raw := rec.GetString("badges")
	if raw == "" {
		return false
	}
	if err := json.Unmarshal([]byte(raw), &badges); err != nil {
		return false
	}
	return slices.Contains(badges, badge)
}

func addListingBadge(rec *core.Record, badge string) {
	var badges []string
	if raw := rec.GetString("badges"); raw != "" {
		_ = json.Unmarshal([]byte(raw), &badges)
	}
	if !slices.Contains(badges, badge) {
		badges = append(badges, badge)
	}
	rec.Set("badges", badges)
	rec.Set("badgesVerifiedAt", time.Now())
}
