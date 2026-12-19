package api

import (
	"fmt"
	"net/http"
	"time"

	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/hook"

	"dev_plaza/backend/internal/plans"
)

func requireAdmin() *hook.Handler[*core.RequestEvent] {
	return &hook.Handler[*core.RequestEvent]{
		Id: "devPlazaRequireAdmin",
		Func: func(e *core.RequestEvent) error {
			if e.Auth == nil {
				return e.UnauthorizedError("Sign in required.", nil)
			}
			if e.HasSuperuserAuth() || e.Auth.GetString("role") == "admin" {
				return e.Next()
			}
			return e.ForbiddenError("Admin access required.", nil)
		},
	}
}

// RegisterAdminRoutes exposes admin console queues, moderation actions,
// entitlement overrides, and core funnel/revenue analytics.
func RegisterAdminRoutes(se *core.ServeEvent, app core.App) {
	group := se.Router.Group("/api/dev-plaza/admin")
	group.Bind(requireAdmin())

	group.GET("/overview", func(e *core.RequestEvent) error {
		users, _ := app.FindAllRecords("users")
		listings, _ := app.FindAllRecords("listings")
		verifs, _ := app.FindRecordsByFilter("verification_applications", "status = 'pending'", "", 500, 0)
		reports, _ := app.FindRecordsByFilter("reports", "status = 'open' || status = 'reviewing'", "", 500, 0)
		badges, _ := app.FindRecordsByFilter("badge_applications", "status = 'pending'", "", 500, 0)
		clicks, _ := app.FindAllRecords("outbound_clicks")
		threads, _ := app.FindAllRecords("threads")
		billing, _ := app.FindAllRecords("billing_events")

		activeListings := 0
		inReviewListings := 0
		totalViews := 0
		totalOutbound := 0
		for _, l := range listings {
			switch l.GetString("status") {
			case "active":
				activeListings++
			case "in_review":
				inReviewListings++
			}
			totalViews += l.GetInt("views")
			totalOutbound += l.GetInt("outboundClicks")
		}

		verifiedSellers := 0
		paidSellers := 0
		for _, u := range users {
			if u.GetInt("verificationTier") >= 1 {
				verifiedSellers++
			}
			if p := u.GetString("plan"); p == "pro" || p == "studio" {
				paidSellers++
			}
		}

		revenueNGN := 0
		for _, ev := range billing {
			if ev.GetString("status") == "paid" {
				revenueNGN += ev.GetInt("amount")
			}
		}

		return e.JSON(http.StatusOK, map[string]any{
			"totalUsers":          len(users),
			"verifiedSellers":     verifiedSellers,
			"paidSellers":         paidSellers,
			"totalListings":       len(listings),
			"activeListings":      activeListings,
			"inReviewListings":    inReviewListings,
			"pendingVerification": len(verifs),
			"pendingBadges":       len(badges),
			"openReports":         len(reports),
			"totalViews":          totalViews,
			"totalOutboundClicks": max(totalOutbound, len(clicks)),
			"totalThreads":        len(threads),
			"revenueNgn":          revenueNGN,
		})
	})

	group.GET("/verification", func(e *core.RequestEvent) error {
		records, err := app.FindRecordsByFilter("verification_applications", "", "-created", 100, 0)
		if err != nil {
			return e.InternalServerError("Failed to load applications.", err)
		}
		var out []map[string]any
		for _, r := range records {
			userEmail, userName := "", ""
			if u, err := app.FindRecordById("users", r.GetString("user")); err == nil {
				userEmail = u.GetString("email")
				userName = u.GetString("name")
			}
			out = append(out, map[string]any{
				"id":                 r.Id,
				"user":               r.GetString("user"),
				"userEmail":          userEmail,
				"userName":           userName,
				"tier":               r.GetInt("tier"),
				"status":             r.GetString("status"),
				"workLink":           r.GetString("workLink"),
				"businessName":       r.GetString("businessName"),
				"registrationNumber": r.GetString("registrationNumber"),
				"documentNote":       r.GetString("documentNote"),
				"notes":              r.GetString("notes"),
				"feePaid":            r.GetBool("feePaid"),
				"reviewerNote":       r.GetString("reviewerNote"),
				"created":            r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, map[string]any{"items": out})
	})

	group.POST("/verification/{id}/review", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Decision string `json:"decision"` // "approved" | "rejected"
			Note     string `json:"note"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if payload.Decision != "approved" && payload.Decision != "rejected" {
			return e.BadRequestError("Decision must be approved or rejected.", nil)
		}
		rec, err := app.FindRecordById("verification_applications", id)
		if err != nil {
			return e.NotFoundError("Application not found.", nil)
		}
		rec.Set("status", payload.Decision)
		rec.Set("reviewerNote", payload.Note)
		rec.Set("reviewedAt", time.Now())
		if !e.HasSuperuserAuth() {
			rec.Set("reviewedBy", e.Auth.Id)
		}
		if err := app.Save(rec); err != nil {
			return e.InternalServerError("Failed to save decision.", err)
		}

		userID := rec.GetString("user")
		tier := rec.GetInt("tier")
		if payload.Decision == "approved" {
			if u, err := app.FindRecordById("users", userID); err == nil {
				if u.GetInt("verificationTier") < tier {
					u.Set("verificationTier", tier)
				}
				u.Set("verificationExpiresAt", time.Now().AddDate(1, 0, 0))
				_ = app.Save(u)
			}
			createNotification(app, userID, "verification", fmt.Sprintf("Tier %d approved", tier), "Your verification badge is now live and valid for 12 months.", "/dashboard/verification")
		} else {
			createNotification(app, userID, "verification", fmt.Sprintf("Tier %d rejected", tier), payload.Note, "/dashboard/verification")
		}

		return e.JSON(http.StatusOK, map[string]any{"status": payload.Decision})
	})

	group.GET("/listings", func(e *core.RequestEvent) error {
		records, err := app.FindRecordsByFilter("listings", "", "-created", 150, 0)
		if err != nil {
			return e.InternalServerError("Failed to load listings.", err)
		}
		var out []map[string]any
		for _, l := range records {
			sellerName := ""
			if u, err := app.FindRecordById("users", l.GetString("seller")); err == nil {
				sellerName = u.GetString("name")
				if sellerName == "" {
					sellerName = u.GetString("email")
				}
			}
			out = append(out, map[string]any{
				"id":                  l.Id,
				"title":               l.GetString("title"),
				"seller":              l.GetString("seller"),
				"sellerName":          sellerName,
				"type":                l.GetString("type"),
				"saleModel":           l.GetString("saleModel"),
				"status":              l.GetString("status"),
				"price":               l.GetFloat("price"),
				"currency":            l.GetString("currency"),
				"featured":            l.GetBool("featured"),
				"isBoosted":           l.GetBool("isBoosted"),
				"sponsoredLabel":      l.GetString("sponsoredLabel"),
				"paymentLink":         l.GetString("paymentLink"),
				"paymentLinkDisabled": l.GetBool("paymentLinkDisabled"),
				"flaggedReason":       l.GetString("flaggedReason"),
				"badges":              l.GetString("badges"),
				"views":               l.GetInt("views"),
				"outboundClicks":      l.GetInt("outboundClicks"),
				"created":             l.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, map[string]any{"items": out})
	})

	group.POST("/listings/{id}/review", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Action string `json:"action"` // "approve" | "pause" | "remove" | "feature" | "unfeature" | "grant_ownership" | "grant_build" | "grant_demo"
			Note   string `json:"note"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		switch payload.Action {
		case "approve":
			rec.Set("status", "active")
			rec.Set("flaggedReason", "")
			if rec.GetDateTime("expiresAt").IsZero() {
				spec := plans.Get("free")
				if u, err := app.FindRecordById("users", rec.GetString("seller")); err == nil {
					spec = plans.Get(u.GetString("plan"))
				}
				rec.Set("expiresAt", time.Now().AddDate(0, 0, spec.ExpiryDays))
			}
			createNotification(app, rec.GetString("seller"), "listing", "Listing approved", fmt.Sprintf("%q is now live on the marketplace.", rec.GetString("title")), "/listings/"+rec.Id)
		case "pause":
			rec.Set("status", "paused")
			createNotification(app, rec.GetString("seller"), "listing", "Listing paused", payload.Note, "/dashboard")
		case "remove":
			rec.Set("status", "removed")
			rec.Set("isBoosted", false)
			rec.Set("featured", false)
			createNotification(app, rec.GetString("seller"), "listing", "Listing removed", payload.Note, "/dashboard")
		case "feature":
			rec.Set("featured", true)
			rec.Set("sponsoredLabel", "featured")
		case "unfeature":
			rec.Set("featured", false)
			if !rec.GetBool("isBoosted") {
				rec.Set("sponsoredLabel", "")
			}
		case "grant_ownership":
			addListingBadge(rec, "ownership")
			createNotification(app, rec.GetString("seller"), "badge", "Ownership badge granted", fmt.Sprintf("%q passed Ownership Check.", rec.GetString("title")), "/listings/"+rec.Id)
		case "grant_build":
			addListingBadge(rec, "build")
			createNotification(app, rec.GetString("seller"), "badge", "Build badge granted", fmt.Sprintf("%q passed Build Check.", rec.GetString("title")), "/listings/"+rec.Id)
		case "grant_demo":
			addListingBadge(rec, "demo")
			createNotification(app, rec.GetString("seller"), "badge", "Demo badge granted", fmt.Sprintf("%q passed Demo Check.", rec.GetString("title")), "/listings/"+rec.Id)
		default:
			return e.BadRequestError("Unknown review action.", nil)
		}
		if err := app.SaveNoValidate(rec); err != nil {
			return e.InternalServerError("Failed to update listing.", err)
		}
		return e.JSON(http.StatusOK, map[string]any{"status": rec.GetString("status"), "badges": rec.GetString("badges"), "featured": rec.GetBool("featured")})
	})

	group.POST("/listings/{id}/payment-link", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Disabled bool   `json:"disabled"`
			Reason   string `json:"reason"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		rec.Set("paymentLinkDisabled", payload.Disabled)
		rec.Set("paymentLinkDisabledReason", payload.Reason)
		if err := app.SaveNoValidate(rec); err != nil {
			return e.InternalServerError("Failed to update payment link status.", err)
		}
		if payload.Disabled {
			createNotification(app, rec.GetString("seller"), "report", "Payment link disabled", fmt.Sprintf("The payment link on %q was disabled: %s", rec.GetString("title"), payload.Reason), "/dashboard")
		}
		return e.JSON(http.StatusOK, map[string]any{"paymentLinkDisabled": payload.Disabled})
	})

	group.GET("/badges", func(e *core.RequestEvent) error {
		records, err := app.FindRecordsByFilter("badge_applications", "", "-created", 100, 0)
		if err != nil {
			return e.InternalServerError("Failed to load badge queue.", err)
		}
		var out []map[string]any
		for _, r := range records {
			title := ""
			if l, err := app.FindRecordById("listings", r.GetString("listing")); err == nil {
				title = l.GetString("title")
			}
			out = append(out, map[string]any{
				"id":           r.Id,
				"listing":      r.GetString("listing"),
				"listingTitle": title,
				"badge":        r.GetString("badge"),
				"status":       r.GetString("status"),
				"evidenceUrl":  r.GetString("evidenceUrl"),
				"notes":        r.GetString("notes"),
				"reviewerNote": r.GetString("reviewerNote"),
				"created":      r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, map[string]any{"items": out})
	})

	group.POST("/badges/{id}/review", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Decision string `json:"decision"`
			Note     string `json:"note"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		rec, err := app.FindRecordById("badge_applications", id)
		if err != nil {
			return e.NotFoundError("Badge application not found.", nil)
		}
		rec.Set("status", payload.Decision)
		rec.Set("reviewerNote", payload.Note)
		rec.Set("reviewedAt", time.Now())
		_ = app.Save(rec)
		if payload.Decision == "approved" {
			if l, err := app.FindRecordById("listings", rec.GetString("listing")); err == nil {
				addListingBadge(l, rec.GetString("badge"))
				_ = app.SaveNoValidate(l)
				createNotification(app, rec.GetString("applicant"), "badge", "Badge approved", fmt.Sprintf("%s badge added to %q.", rec.GetString("badge"), l.GetString("title")), "/listings/"+l.Id)
			}
		} else {
			createNotification(app, rec.GetString("applicant"), "badge", "Badge check declined", payload.Note, "/dashboard")
		}
		return e.JSON(http.StatusOK, map[string]any{"status": payload.Decision})
	})

	group.GET("/reports", func(e *core.RequestEvent) error {
		records, err := app.FindRecordsByFilter("reports", "", "-created", 150, 0)
		if err != nil {
			return e.InternalServerError("Failed to load reports.", err)
		}
		var out []map[string]any
		for _, r := range records {
			out = append(out, map[string]any{
				"id":           r.Id,
				"targetType":   r.GetString("targetType"),
				"targetId":     r.GetString("targetId"),
				"reason":       r.GetString("reason"),
				"details":      r.GetString("details"),
				"contactEmail": r.GetString("contactEmail"),
				"status":       r.GetString("status"),
				"severity":     r.GetString("severity"),
				"resolution":   r.GetString("resolution"),
				"created":      r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, map[string]any{"items": out})
	})

	group.POST("/reports/{id}/resolve", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Status     string `json:"status"` // "reviewing" | "resolved" | "dismissed"
			Resolution string `json:"resolution"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		rec, err := app.FindRecordById("reports", id)
		if err != nil {
			return e.NotFoundError("Report not found.", nil)
		}
		rec.Set("status", payload.Status)
		rec.Set("resolution", payload.Resolution)
		if payload.Status == "resolved" || payload.Status == "dismissed" {
			rec.Set("resolvedAt", time.Now())
		}
		_ = app.Save(rec)
		if reporter := rec.GetString("reporter"); reporter != "" {
			createNotification(app, reporter, "report", "Report updated", fmt.Sprintf("Status: %s. %s", payload.Status, payload.Resolution), "/dashboard/notifications")
		}
		return e.JSON(http.StatusOK, map[string]any{"status": payload.Status})
	})

	group.GET("/users", func(e *core.RequestEvent) error {
		records, err := app.FindRecordsByFilter("users", "", "-created", 150, 0)
		if err != nil {
			return e.InternalServerError("Failed to load users.", err)
		}
		var out []map[string]any
		for _, u := range records {
			out = append(out, map[string]any{
				"id":               u.Id,
				"email":            u.GetString("email"),
				"name":             u.GetString("name"),
				"role":             u.GetString("role"),
				"verificationTier": u.GetInt("verificationTier"),
				"plan":             u.GetString("plan"),
				"planStatus":       u.GetString("planStatus"),
				"boostCredits":     u.GetInt("boostCredits"),
				"suspended":        u.GetBool("suspended"),
				"suspendedReason":  u.GetString("suspendedReason"),
				"created":          u.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, map[string]any{"items": out})
	})

	group.POST("/users/{id}/update", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Role             *string `json:"role"`
			Plan             *string `json:"plan"`
			BoostCredits     *int    `json:"boostCredits"`
			VerificationTier *int    `json:"verificationTier"`
			Suspended        *bool   `json:"suspended"`
			SuspendedReason  *string `json:"suspendedReason"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		u, err := app.FindRecordById("users", id)
		if err != nil {
			return e.NotFoundError("User not found.", nil)
		}
		if payload.Role != nil {
			u.Set("role", *payload.Role)
		}
		if payload.Plan != nil {
			u.Set("plan", *payload.Plan)
			u.Set("planStatus", "active")
		}
		if payload.BoostCredits != nil {
			u.Set("boostCredits", *payload.BoostCredits)
		}
		if payload.VerificationTier != nil {
			u.Set("verificationTier", *payload.VerificationTier)
			if *payload.VerificationTier >= 1 {
				u.Set("verificationExpiresAt", time.Now().AddDate(1, 0, 0))
			}
		}
		if payload.Suspended != nil {
			u.Set("suspended", *payload.Suspended)
			if payload.SuspendedReason != nil {
				u.Set("suspendedReason", *payload.SuspendedReason)
			}
			if *payload.Suspended {
				active, _ := app.FindRecordsByFilter("listings", "seller = {:s} && status = 'active'", "", 100, 0, map[string]any{"s": u.Id})
				for _, l := range active {
					l.Set("status", "paused")
					_ = app.SaveNoValidate(l)
				}
			}
		}
		if err := app.Save(u); err != nil {
			return e.InternalServerError("Failed to update user.", err)
		}
		return e.JSON(http.StatusOK, map[string]any{"id": u.Id, "suspended": u.GetBool("suspended"), "plan": u.GetString("plan")})
	})
}
