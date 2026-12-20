package api

import (
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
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

func isValidEnum(val string, allowed ...string) bool {
	for _, a := range allowed {
		if val == a {
			return true
		}
	}
	return false
}

// RegisterAdminRoutes exposes admin console queues, moderation actions,
// entitlement overrides, billing/link/audit views, KYC preview, and analytics.
func RegisterAdminRoutes(se *core.ServeEvent, app core.App) {
	group := se.Router.Group("/api/dev-plaza/admin")
	group.Bind(requireAdmin())

	registerAdminPlanRoutes(group, app)

	// Overview KPIs + North Star + queue counts
	group.GET("/overview", func(e *core.RequestEvent) error {
		users, _ := app.FindAllRecords("users")
		listings, _ := app.FindAllRecords("listings")
		verifs, _ := app.FindRecordsByFilter("verification_applications", "status = 'pending'", "", 0, 0)
		reports, _ := app.FindRecordsByFilter("reports", "status = 'open' || status = 'reviewing'", "", 0, 0)
		badges, _ := app.FindRecordsByFilter("badge_applications", "status = 'pending'", "", 0, 0)
		clicks, _ := app.FindAllRecords("outbound_clicks")
		threads, _ := app.FindAllRecords("threads")
		billing, _ := app.FindAllRecords("billing_events")

		activeListings := 0
		inReviewListings := 0
		pausedListings := 0
		removedListings := 0
		totalViews := 0
		totalOutbound := 0
		for _, l := range listings {
			switch l.GetString("status") {
			case "active":
				activeListings++
			case "in_review":
				inReviewListings++
			case "paused":
				pausedListings++
			case "removed":
				removedListings++
			}
			totalViews += l.GetInt("views")
			totalOutbound += l.GetInt("outboundClicks")
		}

		verifiedSellers := 0
		paidSellers := 0
		suspendedUsers := 0
		for _, u := range users {
			if u.GetInt("verificationTier") >= 1 {
				verifiedSellers++
			}
			if p := u.GetString("plan"); p == "pro" || p == "studio" {
				paidSellers++
			}
			if u.GetBool("suspended") {
				suspendedUsers++
			}
		}

		urgentReports := 0
		pendingAppeals := 0
		for _, r := range reports {
			if r.GetString("severity") == "urgent" {
				urgentReports++
			}
		}
		if appeals, err := app.FindRecordsByFilter("reports", "appealStatus = 'pending'", "", 0, 0); err == nil {
			pendingAppeals = len(appeals)
		}

		revenueNGN := 0
		revenueByKind := map[string]int{
			"subscription": 0,
			"boost":        0,
			"verification": 0,
		}
		for _, ev := range billing {
			if ev.GetString("status") == "paid" {
				amt := ev.GetInt("amount")
				revenueNGN += amt
				k := ev.GetString("kind")
				revenueByKind[k] += amt
			}
		}

		// North Star: Weekly qualified connections (unique buyer-listing pairs in last 7 days)
		cutoff := time.Now().AddDate(0, 0, -7)
		connPairs := map[string]struct{}{}
		for _, c := range clicks {
			if c.GetDateTime("created").Time().After(cutoff) {
				actor := c.GetString("buyer")
				if actor == "" {
					actor = "anon:" + c.Id
				}
				connPairs[actor+":"+c.GetString("listing")] = struct{}{}
			}
		}
		for _, t := range threads {
			if t.GetDateTime("created").Time().After(cutoff) && t.GetString("listing") != "" {
				connPairs["thread:"+t.Id+":"+t.GetString("listing")] = struct{}{}
			}
		}

		return e.JSON(http.StatusOK, map[string]any{
			"totalUsers":                 len(users),
			"verifiedSellers":            verifiedSellers,
			"paidSellers":                paidSellers,
			"suspendedUsers":             suspendedUsers,
			"totalListings":              len(listings),
			"activeListings":             activeListings,
			"inReviewListings":           inReviewListings,
			"pausedListings":             pausedListings,
			"removedListings":            removedListings,
			"pendingVerification":        len(verifs),
			"pendingBadges":              len(badges),
			"openReports":                len(reports),
			"urgentReports":              urgentReports,
			"pendingAppeals":             pendingAppeals,
			"totalViews":                 totalViews,
			"totalOutboundClicks":        max(totalOutbound, len(clicks)),
			"totalThreads":               len(threads),
			"weeklyQualifiedConnections": len(connPairs),
			"revenueNgn":                 revenueNGN,
			"revenueByKind":              revenueByKind,
		})
	})

	// Time-series funnel, revenue & trust analytics
	group.GET("/analytics", func(e *core.RequestEvent) error {
		rangeParam := e.Request.URL.Query().Get("range")
		days := 30
		switch rangeParam {
		case "7d":
			days = 7
		case "90d":
			days = 90
		default:
			rangeParam = "30d"
		}

		now := time.Now().UTC()
		startDay := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC).AddDate(0, 0, -(days - 1))

		type dayBucket struct {
			Date         string `json:"date"`
			Users        int    `json:"users"`
			Listings     int    `json:"listings"`
			Clicks       int    `json:"clicks"`
			Threads      int    `json:"threads"`
			Subscription int    `json:"subscription"`
			Boost        int    `json:"boost"`
			Verification int    `json:"verification"`
		}

		buckets := make([]*dayBucket, days)
		bucketIndex := make(map[string]*dayBucket, days)
		for i := 0; i < days; i++ {
			d := startDay.AddDate(0, 0, i).Format("2006-01-02")
			b := &dayBucket{Date: d}
			buckets[i] = b
			bucketIndex[d] = b
		}

		users, _ := app.FindAllRecords("users")
		for _, u := range users {
			if b := bucketIndex[u.GetDateTime("created").Time().UTC().Format("2006-01-02")]; b != nil {
				b.Users++
			}
		}

		listings, _ := app.FindAllRecords("listings")
		for _, l := range listings {
			if b := bucketIndex[l.GetDateTime("created").Time().UTC().Format("2006-01-02")]; b != nil {
				b.Listings++
			}
		}

		clicks, _ := app.FindAllRecords("outbound_clicks")
		for _, c := range clicks {
			if b := bucketIndex[c.GetDateTime("created").Time().UTC().Format("2006-01-02")]; b != nil {
				b.Clicks++
			}
		}

		threads, _ := app.FindAllRecords("threads")
		for _, t := range threads {
			if b := bucketIndex[t.GetDateTime("created").Time().UTC().Format("2006-01-02")]; b != nil {
				b.Threads++
			}
		}

		billing, _ := app.FindAllRecords("billing_events")
		for _, ev := range billing {
			if ev.GetString("status") != "paid" {
				continue
			}
			b := bucketIndex[ev.GetDateTime("created").Time().UTC().Format("2006-01-02")]
			if b == nil {
				continue
			}
			amt := ev.GetInt("amount")
			switch ev.GetString("kind") {
			case "subscription":
				b.Subscription += amt
			case "boost":
				b.Boost += amt
			case "verification":
				b.Verification += amt
			}
		}

		// Trust metrics
		verifs, _ := app.FindAllRecords("verification_applications")
		verifApproved, verifDecided := 0, 0
		for _, v := range verifs {
			st := v.GetString("status")
			if st == "approved" {
				verifApproved++
				verifDecided++
			} else if st == "rejected" {
				verifDecided++
			}
		}
		verifApprovalRate := 0.0
		if verifDecided > 0 {
			verifApprovalRate = float64(verifApproved) / float64(verifDecided) * 100
		}

		reports, _ := app.FindAllRecords("reports")
		var resHours []float64
		for _, r := range reports {
			st := r.GetString("status")
			if (st == "resolved" || st == "dismissed") && !r.GetDateTime("resolvedAt").IsZero() {
				hrs := r.GetDateTime("resolvedAt").Time().Sub(r.GetDateTime("created").Time()).Hours()
				if hrs >= 0 {
					resHours = append(resHours, hrs)
				}
			}
		}
		sort.Float64s(resHours)
		medianResolutionHours := 0.0
		if len(resHours) > 0 {
			mid := len(resHours) / 2
			if len(resHours)%2 == 0 {
				medianResolutionHours = (resHours[mid-1] + resHours[mid]) / 2
			} else {
				medianResolutionHours = resHours[mid]
			}
		}

		reportRatePer1k := 0.0
		if len(listings) > 0 {
			reportRatePer1k = float64(len(reports)) / float64(len(listings)) * 1000
		}

		return e.JSON(http.StatusOK, map[string]any{
			"range":  rangeParam,
			"series": buckets,
			"trust": map[string]any{
				"verificationApprovalRate": verifApprovalRate,
				"medianResolutionHours":    medianResolutionHours,
				"reportRatePer1000":        reportRatePer1k,
				"totalReports":             len(reports),
			},
		})
	})

	// Verification queue
	group.GET("/verification", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 20, "-created", map[string]bool{
			"-created": true, "created": true, "-tier": true, "tier": true, "status": true, "-status": true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if st := strings.TrimSpace(q.Get("status")); st != "" && st != "all" {
			filters = append(filters, "status = {:status}")
			params["status"] = st
		}
		if tier := strings.TrimSpace(q.Get("tier")); tier != "" && tier != "all" {
			filters = append(filters, "tier = {:tier}")
			params["tier"] = tier
		}
		if pp.Q != "" {
			filters = append(filters, "(businessName ~ {:q} || registrationNumber ~ {:q} || workLink ~ {:q} || notes ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "verification_applications", filter, params)
		records, err := app.FindRecordsByFilter("verification_applications", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load applications.", err)
		}

		userIDs := make([]string, 0, len(records)*2)
		for _, r := range records {
			userIDs = append(userIDs, r.GetString("user"), r.GetString("reviewedBy"))
		}
		usersMap := loadRecordsMap(app, "users", userIDs)

		out := make([]map[string]any, 0, len(records))
		for _, r := range records {
			u := usersMap[r.GetString("user")]
			rev := usersMap[r.GetString("reviewedBy")]
			userEmail, userName, revEmail := "", "", ""
			if u != nil {
				userEmail = u.GetString("email")
				userName = u.GetString("name")
			}
			if rev != nil {
				revEmail = rev.GetString("email")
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
				"hasDocument":        r.GetString("documentFile") != "",
				"documentFile":       r.GetString("documentFile"),
				"notes":              r.GetString("notes"),
				"feePaid":            r.GetBool("feePaid"),
				"reviewerNote":       r.GetString("reviewerNote"),
				"reviewedBy":         r.GetString("reviewedBy"),
				"reviewedByEmail":    revEmail,
				"reviewedAt":         r.GetDateTime("reviewedAt").String(),
				"created":            r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
	})

	// Stream protected KYC document to admin (inline preview or download) with audit log
	group.GET("/verification/{id}/document", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		rec, err := app.FindRecordById("verification_applications", id)
		if err != nil {
			return e.NotFoundError("Application not found.", nil)
		}
		filename := rec.GetString("documentFile")
		if filename == "" {
			return e.NotFoundError("No document uploaded for this application.", nil)
		}

		fsys, err := app.NewFilesystem()
		if err != nil {
			return e.InternalServerError("Storage unavailable.", err)
		}
		defer fsys.Close()

		key := rec.BaseFilesPath() + "/" + filename
		logAdminAction(app, e, auditEntry{
			Action:     "kyc.viewed",
			TargetType: "verification",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("Viewed KYC document %s", filename),
		})

		e.Response.Header().Set("Cache-Control", "no-store")
		e.Response.Header().Set("X-Content-Type-Options", "nosniff")
		if e.Request.URL.Query().Get("download") == "1" {
			e.Response.Header().Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", filename))
		} else {
			e.Response.Header().Set("Content-Disposition", fmt.Sprintf("inline; filename=%q", filename))
		}
		return fsys.Serve(e.Response, e.Request, key, filename)
	})

	group.POST("/verification/{id}/review", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Decision string `json:"decision"`
			Note     string `json:"note"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if !isValidEnum(payload.Decision, "approved", "rejected") {
			return e.BadRequestError("Decision must be approved or rejected.", nil)
		}
		payload.Note = strings.TrimSpace(payload.Note)
		if payload.Decision == "rejected" && payload.Note == "" {
			return e.BadRequestError("A rejection reason is required.", nil)
		}

		rec, err := app.FindRecordById("verification_applications", id)
		if err != nil {
			return e.NotFoundError("Application not found.", nil)
		}
		prevStatus := rec.GetString("status")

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
				if err := app.Save(u); err != nil {
					return e.InternalServerError("Failed to update user verification tier.", err)
				}
			}
			// Close out any duplicate pending applications for the same user & tier.
			if dups, err := app.FindRecordsByFilter(
				"verification_applications",
				"user = {:user} && tier = {:tier} && status = 'pending' && id != {:id}",
				"",
				50,
				0,
				dbx.Params{"user": userID, "tier": tier, "id": rec.Id},
			); err == nil {
				for _, dup := range dups {
					dup.Set("status", "rejected")
					dup.Set("reviewerNote", "Superseded by approved application.")
					dup.Set("reviewedAt", time.Now())
					if !e.HasSuperuserAuth() {
						dup.Set("reviewedBy", e.Auth.Id)
					}
					_ = app.Save(dup)
				}
			}
			// Cancel any leftover pending billing checkouts for the same tier.
			if pendingBills, err := app.FindRecordsByFilter(
				"billing_events",
				"user = {:user} && kind = 'verification' && plan = {:plan} && status = 'pending'",
				"",
				50,
				0,
				dbx.Params{"user": userID, "plan": fmt.Sprintf("tier-%d", tier)},
			); err == nil {
				for _, pb := range pendingBills {
					pb.Set("status", "canceled")
					pb.Set("note", strings.TrimSpace(pb.GetString("note"))+" (superseded — approved)")
					_ = app.Save(pb)
				}
			}
			createNotification(app, userID, "verification", fmt.Sprintf("Tier %d approved", tier), "Your verification badge is now live and valid for 12 months.", "/dashboard/verification")
		} else {
			createNotification(app, userID, "verification", fmt.Sprintf("Tier %d rejected", tier), payload.Note, "/dashboard/verification")
		}

		logAdminAction(app, e, auditEntry{
			Action:     "verification." + payload.Decision,
			TargetType: "verification",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("Tier %d verification %s for user %s", tier, payload.Decision, userID),
			Reason:     payload.Note,
			Before:     map[string]any{"status": prevStatus},
			After:      map[string]any{"status": payload.Decision, "tier": tier},
		})
		return e.JSON(http.StatusOK, map[string]any{"status": payload.Decision})
	})

	// Listings queue & catalog
	group.GET("/listings", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 20, "-created", map[string]bool{
			"-created": true, "created": true, "-views": true, "-outboundClicks": true, "-price": true, "price": true, "title": true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if st := strings.TrimSpace(q.Get("status")); st != "" && st != "all" {
			filters = append(filters, "status = {:status}")
			params["status"] = st
		}
		if typ := strings.TrimSpace(q.Get("type")); typ != "" && typ != "all" {
			filters = append(filters, "type = {:type}")
			params["type"] = typ
		}
		if sm := strings.TrimSpace(q.Get("saleModel")); sm != "" && sm != "all" {
			filters = append(filters, "saleModel = {:saleModel}")
			params["saleModel"] = sm
		}
		if q.Get("flagged") == "1" {
			filters = append(filters, "flaggedReason != ''")
		}
		if q.Get("featured") == "1" {
			filters = append(filters, "featured = true")
		}
		if q.Get("disabled") == "1" {
			filters = append(filters, "paymentLinkDisabled = true")
		}
		if pp.Q != "" {
			filters = append(filters, "(title ~ {:q} || summary ~ {:q} || paymentLink ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "listings", filter, params)
		records, err := app.FindRecordsByFilter("listings", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load listings.", err)
		}

		sellerIDs := make([]string, 0, len(records))
		for _, l := range records {
			sellerIDs = append(sellerIDs, l.GetString("seller"))
		}
		usersMap := loadRecordsMap(app, "users", sellerIDs)

		out := make([]map[string]any, 0, len(records))
		for _, l := range records {
			sellerName, sellerEmail := "", ""
			if u := usersMap[l.GetString("seller")]; u != nil {
				sellerName = u.GetString("name")
				sellerEmail = u.GetString("email")
				if sellerName == "" {
					sellerName = sellerEmail
				}
			}
			out = append(out, map[string]any{
				"id":                        l.Id,
				"title":                     l.GetString("title"),
				"seller":                    l.GetString("seller"),
				"sellerName":                sellerName,
				"sellerEmail":               sellerEmail,
				"type":                      l.GetString("type"),
				"saleModel":                 l.GetString("saleModel"),
				"status":                    l.GetString("status"),
				"price":                     l.GetFloat("price"),
				"currency":                  l.GetString("currency"),
				"featured":                  l.GetBool("featured"),
				"isBoosted":                 l.GetBool("isBoosted"),
				"boostExpiresAt":            l.GetDateTime("boostExpiresAt").String(),
				"sponsoredLabel":            l.GetString("sponsoredLabel"),
				"paymentLink":               l.GetString("paymentLink"),
				"paymentLinkDisabled":       l.GetBool("paymentLinkDisabled"),
				"paymentLinkDisabledReason": l.GetString("paymentLinkDisabledReason"),
				"flaggedReason":             l.GetString("flaggedReason"),
				"autoCheckNotes":            l.GetString("autoCheckNotes"),
				"badges":                    parseJSONStringSlice(l.GetString("badges")),
				"views":                     l.GetInt("views"),
				"uniqueViews":               l.GetInt("uniqueViews"),
				"outboundClicks":            l.GetInt("outboundClicks"),
				"expiresAt":                 l.GetDateTime("expiresAt").String(),
				"created":                   l.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
	})

	group.POST("/listings/{id}/review", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Action         string `json:"action"`
			Note           string `json:"note"`
			SponsoredLabel string `json:"sponsoredLabel"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		payload.Note = strings.TrimSpace(payload.Note)
		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		before := map[string]any{
			"status":         rec.GetString("status"),
			"featured":       rec.GetBool("featured"),
			"isBoosted":      rec.GetBool("isBoosted"),
			"sponsoredLabel": rec.GetString("sponsoredLabel"),
			"badges":         parseJSONStringSlice(rec.GetString("badges")),
		}

		forfeitedBoosts := 0
		switch payload.Action {
		case "approve":
			rec.Set("status", "active")
			rec.Set("flaggedReason", "")
			if rec.GetDateTime("expiresAt").IsZero() {
				spec := plans.GetFromApp(app, "free")
				if u, err := app.FindRecordById("users", rec.GetString("seller")); err == nil {
					spec = plans.GetFromApp(app, u.GetString("plan"))
				}
				rec.Set("expiresAt", time.Now().AddDate(0, 0, spec.ExpiryDays))
			}
			createNotification(app, rec.GetString("seller"), "listing", "Listing approved", fmt.Sprintf("%q is now live on the marketplace.", rec.GetString("title")), "/listings/"+rec.Id)
		case "pause":
			rec.Set("status", "paused")
			msg := payload.Note
			if msg == "" {
				msg = fmt.Sprintf("%q was paused by moderation.", rec.GetString("title"))
			}
			createNotification(app, rec.GetString("seller"), "listing", "Listing paused", msg, "/dashboard")
		case "remove":
			rec.Set("status", "removed")
			rec.Set("isBoosted", false)
			rec.Set("boostExpiresAt", "")
			rec.Set("featured", false)
			rec.Set("sponsoredLabel", "")
			// Forfeit all active boosts per PRODUCT.md §10.4
			if boosts, err := app.FindRecordsByFilter("boosts", "listing = {:l} && status = 'active'", "", 0, 0, dbx.Params{"l": rec.Id}); err == nil {
				for _, b := range boosts {
					b.Set("status", "forfeited")
					if app.Save(b) == nil {
						forfeitedBoosts++
					}
				}
			}
			msg := payload.Note
			if msg == "" {
				msg = fmt.Sprintf("%q was removed by moderation.", rec.GetString("title"))
			}
			createNotification(app, rec.GetString("seller"), "listing", "Listing removed", msg, "/dashboard")
		case "feature":
			label := payload.SponsoredLabel
			if !isValidEnum(label, "featured", "sponsored") {
				label = "featured"
			}
			rec.Set("featured", true)
			rec.Set("sponsoredLabel", label)
		case "unfeature":
			rec.Set("featured", false)
			if !rec.GetBool("isBoosted") {
				rec.Set("sponsoredLabel", "")
			} else {
				rec.Set("sponsoredLabel", "sponsored")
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

		after := map[string]any{
			"status":          rec.GetString("status"),
			"featured":        rec.GetBool("featured"),
			"isBoosted":       rec.GetBool("isBoosted"),
			"sponsoredLabel":  rec.GetString("sponsoredLabel"),
			"badges":          parseJSONStringSlice(rec.GetString("badges")),
			"forfeitedBoosts": forfeitedBoosts,
		}
		logAdminAction(app, e, auditEntry{
			Action:     "listing." + payload.Action,
			TargetType: "listing",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("Listing %q: %s", rec.GetString("title"), payload.Action),
			Reason:     payload.Note,
			Before:     before,
			After:      after,
		})
		return e.JSON(http.StatusOK, after)
	})

	// Revoke a badge from a listing
	group.POST("/listings/{id}/badges/revoke", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Badge  string `json:"badge"`
			Reason string `json:"reason"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if !isValidEnum(payload.Badge, "ownership", "build", "demo") {
			return e.BadRequestError("Badge must be ownership, build, or demo.", nil)
		}
		payload.Reason = strings.TrimSpace(payload.Reason)
		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		before := parseJSONStringSlice(rec.GetString("badges"))
		if !removeListingBadge(rec, payload.Badge) {
			return e.BadRequestError("Listing does not have that badge.", nil)
		}
		if err := app.SaveNoValidate(rec); err != nil {
			return e.InternalServerError("Failed to revoke badge.", err)
		}
		after := parseJSONStringSlice(rec.GetString("badges"))
		msg := fmt.Sprintf("The %s badge was removed from %q.", payload.Badge, rec.GetString("title"))
		if payload.Reason != "" {
			msg += " Reason: " + payload.Reason
		}
		createNotification(app, rec.GetString("seller"), "badge", "Listing badge revoked", msg, "/dashboard")
		logAdminAction(app, e, auditEntry{
			Action:     "listing.badge_revoked",
			TargetType: "listing",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("Revoked %s badge from %q", payload.Badge, rec.GetString("title")),
			Reason:     payload.Reason,
			Before:     map[string]any{"badges": before},
			After:      map[string]any{"badges": after},
		})
		return e.JSON(http.StatusOK, map[string]any{"badges": after})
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
		payload.Reason = strings.TrimSpace(payload.Reason)
		if payload.Disabled && payload.Reason == "" {
			return e.BadRequestError("A reason is required to disable a payment link.", nil)
		}
		rec, err := app.FindRecordById("listings", id)
		if err != nil {
			return e.NotFoundError("Listing not found.", nil)
		}
		before := map[string]any{
			"paymentLinkDisabled":       rec.GetBool("paymentLinkDisabled"),
			"paymentLinkDisabledReason": rec.GetString("paymentLinkDisabledReason"),
		}
		rec.Set("paymentLinkDisabled", payload.Disabled)
		if payload.Disabled {
			rec.Set("paymentLinkDisabledReason", payload.Reason)
		} else {
			rec.Set("paymentLinkDisabledReason", "")
		}
		if err := app.SaveNoValidate(rec); err != nil {
			return e.InternalServerError("Failed to update payment link status.", err)
		}
		action := "payment_link.enabled"
		if payload.Disabled {
			action = "payment_link.disabled"
			createNotification(app, rec.GetString("seller"), "report", "Payment link disabled", fmt.Sprintf("The payment link on %q was disabled: %s", rec.GetString("title"), payload.Reason), "/dashboard")
		} else {
			createNotification(app, rec.GetString("seller"), "report", "Payment link re-enabled", fmt.Sprintf("The payment link on %q is active again.", rec.GetString("title")), "/dashboard")
		}
		logAdminAction(app, e, auditEntry{
			Action:     action,
			TargetType: "link",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("Payment link on %q set disabled=%v", rec.GetString("title"), payload.Disabled),
			Reason:     payload.Reason,
			Before:     before,
			After: map[string]any{
				"paymentLinkDisabled":       rec.GetBool("paymentLinkDisabled"),
				"paymentLinkDisabledReason": rec.GetString("paymentLinkDisabledReason"),
			},
		})
		return e.JSON(http.StatusOK, map[string]any{"paymentLinkDisabled": payload.Disabled})
	})

	// Badge applications queue
	group.GET("/badges", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 20, "-created", map[string]bool{
			"-created": true, "created": true, "status": true, "-status": true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if st := strings.TrimSpace(q.Get("status")); st != "" && st != "all" {
			filters = append(filters, "status = {:status}")
			params["status"] = st
		}
		if badge := strings.TrimSpace(q.Get("badge")); badge != "" && badge != "all" {
			filters = append(filters, "badge = {:badge}")
			params["badge"] = badge
		}
		if pp.Q != "" {
			filters = append(filters, "(evidenceUrl ~ {:q} || notes ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "badge_applications", filter, params)
		records, err := app.FindRecordsByFilter("badge_applications", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load badge queue.", err)
		}

		listingIDs := make([]string, 0, len(records))
		userIDs := make([]string, 0, len(records)*2)
		for _, r := range records {
			listingIDs = append(listingIDs, r.GetString("listing"))
			userIDs = append(userIDs, r.GetString("applicant"), r.GetString("reviewedBy"))
		}
		listingsMap := loadRecordsMap(app, "listings", listingIDs)
		usersMap := loadRecordsMap(app, "users", userIDs)

		out := make([]map[string]any, 0, len(records))
		for _, r := range records {
			title, appEmail, revEmail := "", "", ""
			if l := listingsMap[r.GetString("listing")]; l != nil {
				title = l.GetString("title")
			}
			if u := usersMap[r.GetString("applicant")]; u != nil {
				appEmail = u.GetString("email")
			}
			if u := usersMap[r.GetString("reviewedBy")]; u != nil {
				revEmail = u.GetString("email")
			}
			out = append(out, map[string]any{
				"id":              r.Id,
				"listing":         r.GetString("listing"),
				"listingTitle":    title,
				"applicant":       r.GetString("applicant"),
				"applicantEmail":  appEmail,
				"badge":           r.GetString("badge"),
				"status":          r.GetString("status"),
				"evidenceUrl":     r.GetString("evidenceUrl"),
				"notes":           r.GetString("notes"),
				"reviewerNote":    r.GetString("reviewerNote"),
				"reviewedBy":      r.GetString("reviewedBy"),
				"reviewedByEmail": revEmail,
				"reviewedAt":      r.GetDateTime("reviewedAt").String(),
				"created":         r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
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
		if !isValidEnum(payload.Decision, "approved", "rejected") {
			return e.BadRequestError("Decision must be approved or rejected.", nil)
		}
		payload.Note = strings.TrimSpace(payload.Note)
		if payload.Decision == "rejected" && payload.Note == "" {
			return e.BadRequestError("A rejection reason is required.", nil)
		}

		rec, err := app.FindRecordById("badge_applications", id)
		if err != nil {
			return e.NotFoundError("Badge application not found.", nil)
		}
		prevStatus := rec.GetString("status")

		rec.Set("status", payload.Decision)
		rec.Set("reviewerNote", payload.Note)
		rec.Set("reviewedAt", time.Now())
		if !e.HasSuperuserAuth() {
			rec.Set("reviewedBy", e.Auth.Id)
		}
		if err := app.Save(rec); err != nil {
			return e.InternalServerError("Failed to save badge decision.", err)
		}

		listingTitle := ""
		if payload.Decision == "approved" {
			if l, err := app.FindRecordById("listings", rec.GetString("listing")); err == nil {
				listingTitle = l.GetString("title")
				addListingBadge(l, rec.GetString("badge"))
				if err := app.SaveNoValidate(l); err != nil {
					return e.InternalServerError("Failed to attach badge to listing.", err)
				}
				createNotification(app, rec.GetString("applicant"), "badge", "Badge approved", fmt.Sprintf("%s badge added to %q.", rec.GetString("badge"), listingTitle), "/listings/"+l.Id)
			}
		} else {
			createNotification(app, rec.GetString("applicant"), "badge", "Badge check declined", payload.Note, "/dashboard")
		}

		logAdminAction(app, e, auditEntry{
			Action:     "badge." + payload.Decision,
			TargetType: "badge",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("%s badge %s for listing %s", rec.GetString("badge"), payload.Decision, rec.GetString("listing")),
			Reason:     payload.Note,
			Before:     map[string]any{"status": prevStatus},
			After:      map[string]any{"status": payload.Decision, "badge": rec.GetString("badge")},
		})
		return e.JSON(http.StatusOK, map[string]any{"status": payload.Decision})
	})

	// Reports & appeals queue
	group.GET("/reports", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 20, "-severity,-created", map[string]bool{
			"-severity,-created": true, "-created": true, "created": true, "status": true, "-status": true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if st := strings.TrimSpace(q.Get("status")); st != "" && st != "all" {
			filters = append(filters, "status = {:status}")
			params["status"] = st
		}
		if sev := strings.TrimSpace(q.Get("severity")); sev != "" && sev != "all" {
			filters = append(filters, "severity = {:severity}")
			params["severity"] = sev
		}
		if tt := strings.TrimSpace(q.Get("targetType")); tt != "" && tt != "all" {
			filters = append(filters, "targetType = {:targetType}")
			params["targetType"] = tt
		}
		if ap := strings.TrimSpace(q.Get("appealStatus")); ap != "" && ap != "all" {
			filters = append(filters, "appealStatus = {:appealStatus}")
			params["appealStatus"] = ap
		}
		if pp.Q != "" {
			filters = append(filters, "(details ~ {:q} || targetId ~ {:q} || contactEmail ~ {:q} || resolution ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "reports", filter, params)
		records, err := app.FindRecordsByFilter("reports", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load reports.", err)
		}

		userIDs := make([]string, 0, len(records)*2)
		for _, r := range records {
			userIDs = append(userIDs, r.GetString("reporter"), r.GetString("resolvedBy"))
		}
		usersMap := loadRecordsMap(app, "users", userIDs)

		out := make([]map[string]any, 0, len(records))
		for _, r := range records {
			repEmail, resEmail := "", ""
			if u := usersMap[r.GetString("reporter")]; u != nil {
				repEmail = u.GetString("email")
			}
			if u := usersMap[r.GetString("resolvedBy")]; u != nil {
				resEmail = u.GetString("email")
			}
			appealStatus := r.GetString("appealStatus")
			if appealStatus == "" {
				appealStatus = "none"
			}
			out = append(out, map[string]any{
				"id":              r.Id,
				"reporter":        r.GetString("reporter"),
				"reporterEmail":   repEmail,
				"targetType":      r.GetString("targetType"),
				"targetId":        r.GetString("targetId"),
				"reason":          r.GetString("reason"),
				"details":         r.GetString("details"),
				"contactEmail":    r.GetString("contactEmail"),
				"status":          r.GetString("status"),
				"severity":        r.GetString("severity"),
				"resolution":      r.GetString("resolution"),
				"resolvedBy":      r.GetString("resolvedBy"),
				"resolvedByEmail": resEmail,
				"resolvedAt":      r.GetDateTime("resolvedAt").String(),
				"appealStatus":    appealStatus,
				"appealNote":      r.GetString("appealNote"),
				"appealedAt":      r.GetDateTime("appealedAt").String(),
				"created":         r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
	})

	// Read-only context preview for a reported target
	group.GET("/reports/{id}/context", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		rec, err := app.FindRecordById("reports", id)
		if err != nil {
			return e.NotFoundError("Report not found.", nil)
		}
		targetType := rec.GetString("targetType")
		targetID := rec.GetString("targetId")
		contextData := map[string]any{"targetType": targetType, "targetId": targetID, "found": false}

		switch targetType {
		case "listing", "link":
			if l, err := app.FindRecordById("listings", targetID); err == nil {
				sellerEmail := ""
				if u, uErr := app.FindRecordById("users", l.GetString("seller")); uErr == nil {
					sellerEmail = u.GetString("email")
				}
				contextData["found"] = true
				contextData["listing"] = map[string]any{
					"id":                        l.Id,
					"title":                     l.GetString("title"),
					"status":                    l.GetString("status"),
					"seller":                    l.GetString("seller"),
					"sellerEmail":               sellerEmail,
					"price":                     l.GetFloat("price"),
					"currency":                  l.GetString("currency"),
					"paymentLink":               l.GetString("paymentLink"),
					"paymentLinkDisabled":       l.GetBool("paymentLinkDisabled"),
					"paymentLinkDisabledReason": l.GetString("paymentLinkDisabledReason"),
					"flaggedReason":             l.GetString("flaggedReason"),
					"outboundClicks":            l.GetInt("outboundClicks"),
					"badges":                    parseJSONStringSlice(l.GetString("badges")),
				}
			}
		case "user":
			if u, err := app.FindRecordById("users", targetID); err == nil {
				contextData["found"] = true
				contextData["user"] = map[string]any{
					"id":               u.Id,
					"name":             u.GetString("name"),
					"email":            u.GetString("email"),
					"plan":             u.GetString("plan"),
					"verificationTier": u.GetInt("verificationTier"),
					"suspended":        u.GetBool("suspended"),
					"suspendedReason":  u.GetString("suspendedReason"),
					"created":          u.GetDateTime("created").String(),
				}
			}
		case "message":
			if m, err := app.FindRecordById("messages", targetID); err == nil {
				senderEmail := ""
				if u, uErr := app.FindRecordById("users", m.GetString("sender")); uErr == nil {
					senderEmail = u.GetString("email")
				}
				contextData["found"] = true
				contextData["message"] = map[string]any{
					"id":          m.Id,
					"thread":      m.GetString("thread"),
					"sender":      m.GetString("sender"),
					"senderEmail": senderEmail,
					"body":        m.GetString("body"),
					"created":     m.GetDateTime("created").String(),
				}
			} else if t, err := app.FindRecordById("threads", targetID); err == nil {
				msgs, _ := app.FindRecordsByFilter("messages", "thread = {:t}", "-created", 10, 0, dbx.Params{"t": t.Id})
				items := make([]map[string]any, 0, len(msgs))
				for _, m := range msgs {
					items = append(items, map[string]any{
						"id":      m.Id,
						"sender":  m.GetString("sender"),
						"body":    m.GetString("body"),
						"created": m.GetDateTime("created").String(),
					})
				}
				contextData["found"] = true
				contextData["thread"] = map[string]any{
					"id":       t.Id,
					"subject":  t.GetString("subject"),
					"messages": items,
				}
			}
		}

		return e.JSON(http.StatusOK, contextData)
	})

	group.POST("/reports/{id}/resolve", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Status       string `json:"status"`
			Resolution   string `json:"resolution"`
			AppealStatus string `json:"appealStatus"`
			AppealNote   string `json:"appealNote"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if !isValidEnum(payload.Status, "open", "reviewing", "resolved", "dismissed") {
			return e.BadRequestError("Invalid report status.", nil)
		}
		if payload.AppealStatus != "" && !isValidEnum(payload.AppealStatus, "none", "pending", "upheld", "rejected") {
			return e.BadRequestError("Invalid appeal status.", nil)
		}
		payload.Resolution = strings.TrimSpace(payload.Resolution)
		payload.AppealNote = strings.TrimSpace(payload.AppealNote)

		rec, err := app.FindRecordById("reports", id)
		if err != nil {
			return e.NotFoundError("Report not found.", nil)
		}
		before := map[string]any{
			"status":       rec.GetString("status"),
			"appealStatus": rec.GetString("appealStatus"),
		}

		rec.Set("status", payload.Status)
		rec.Set("resolution", payload.Resolution)
		if payload.Status == "resolved" || payload.Status == "dismissed" {
			rec.Set("resolvedAt", time.Now())
			if !e.HasSuperuserAuth() {
				rec.Set("resolvedBy", e.Auth.Id)
			}
		}
		if payload.AppealStatus != "" {
			rec.Set("appealStatus", payload.AppealStatus)
			if payload.AppealStatus == "pending" && rec.GetDateTime("appealedAt").IsZero() {
				rec.Set("appealedAt", time.Now())
			}
			if payload.AppealNote != "" {
				rec.Set("appealNote", payload.AppealNote)
			}
		}
		if err := app.Save(rec); err != nil {
			return e.InternalServerError("Failed to update report.", err)
		}

		if reporter := rec.GetString("reporter"); reporter != "" {
			createNotification(app, reporter, "report", "Report updated", fmt.Sprintf("Status: %s. %s", payload.Status, payload.Resolution), "/dashboard/notifications")
		}
		logAdminAction(app, e, auditEntry{
			Action:     "report." + payload.Status,
			TargetType: "report",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("Report on %s (%s) marked %s", rec.GetString("targetType"), rec.GetString("targetId"), payload.Status),
			Reason:     payload.Resolution,
			Before:     before,
			After: map[string]any{
				"status":       rec.GetString("status"),
				"appealStatus": rec.GetString("appealStatus"),
			},
		})
		return e.JSON(http.StatusOK, map[string]any{
			"status":       rec.GetString("status"),
			"appealStatus": rec.GetString("appealStatus"),
		})
	})

	// Users directory & entitlement overrides
	group.GET("/users", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 20, "-created", map[string]bool{
			"-created": true, "created": true, "email": true, "-boostCredits": true, "-verificationTier": true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if role := strings.TrimSpace(q.Get("role")); role != "" && role != "all" {
			filters = append(filters, "role = {:role}")
			params["role"] = role
		}
		if plan := strings.TrimSpace(q.Get("plan")); plan != "" && plan != "all" {
			filters = append(filters, "plan = {:plan}")
			params["plan"] = plan
		}
		if tier := strings.TrimSpace(q.Get("tier")); tier != "" && tier != "all" {
			filters = append(filters, "verificationTier = {:tier}")
			params["tier"] = tier
		}
		if susp := strings.TrimSpace(q.Get("suspended")); susp == "1" {
			filters = append(filters, "suspended = true")
		} else if susp == "0" {
			filters = append(filters, "suspended = false")
		}
		if pp.Q != "" {
			filters = append(filters, "(email ~ {:q} || name ~ {:q} || phone ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "users", filter, params)
		records, err := app.FindRecordsByFilter("users", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load users.", err)
		}

		out := make([]map[string]any, 0, len(records))
		for _, u := range records {
			role := u.GetString("role")
			if role == "" {
				role = "user"
			}
			plan := u.GetString("plan")
			if plan == "" {
				plan = "free"
			}
			out = append(out, map[string]any{
				"id":                    u.Id,
				"email":                 u.GetString("email"),
				"name":                  u.GetString("name"),
				"role":                  role,
				"verificationTier":      u.GetInt("verificationTier"),
				"verificationExpiresAt": u.GetDateTime("verificationExpiresAt").String(),
				"plan":                  plan,
				"planStatus":            u.GetString("planStatus"),
				"planPeriodEnd":         u.GetDateTime("planPeriodEnd").String(),
				"boostCredits":          u.GetInt("boostCredits"),
				"suspended":             u.GetBool("suspended"),
				"suspendedReason":       u.GetString("suspendedReason"),
				"created":               u.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
	})

	group.POST("/users/{id}/update", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload struct {
			Role             *string `json:"role"`
			Plan             *string `json:"plan"`
			PlanPeriodEnd    *string `json:"planPeriodEnd"`
			BoostCredits     *int    `json:"boostCredits"`
			VerificationTier *int    `json:"verificationTier"`
			Suspended        *bool   `json:"suspended"`
			SuspendedReason  *string `json:"suspendedReason"`
		}
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}

		isSelf := !e.HasSuperuserAuth() && e.Auth != nil && e.Auth.Id == id
		if payload.Role != nil {
			if !isValidEnum(*payload.Role, "user", "admin") {
				return e.BadRequestError("Role must be user or admin.", nil)
			}
			if isSelf && *payload.Role != "admin" {
				return e.BadRequestError("You cannot remove your own admin role.", nil)
			}
		}
		var targetPlanSpec plans.Spec
		hasTargetPlan := false
		if payload.Plan != nil {
			spec, ok := plans.FindBySlug(app, *payload.Plan)
			if !ok {
				return e.BadRequestError("Unknown plan slug.", nil)
			}
			targetPlanSpec = spec
			hasTargetPlan = true
		}
		if payload.BoostCredits != nil && *payload.BoostCredits < 0 {
			return e.BadRequestError("Boost credits cannot be negative.", nil)
		}
		if payload.VerificationTier != nil && (*payload.VerificationTier < 0 || *payload.VerificationTier > 2) {
			return e.BadRequestError("Verification tier must be 0, 1, or 2.", nil)
		}
		if payload.Suspended != nil && *payload.Suspended && isSelf {
			return e.BadRequestError("You cannot suspend your own account.", nil)
		}

		u, err := app.FindRecordById("users", id)
		if err != nil {
			return e.NotFoundError("User not found.", nil)
		}
		before := map[string]any{
			"role":             u.GetString("role"),
			"plan":             u.GetString("plan"),
			"planStatus":       u.GetString("planStatus"),
			"planPeriodEnd":    u.GetDateTime("planPeriodEnd").String(),
			"boostCredits":     u.GetInt("boostCredits"),
			"verificationTier": u.GetInt("verificationTier"),
			"suspended":        u.GetBool("suspended"),
			"suspendedReason":  u.GetString("suspendedReason"),
		}

		if payload.Role != nil {
			u.Set("role", *payload.Role)
		}
		if hasTargetPlan {
			u.Set("plan", targetPlanSpec.ID)
			u.Set("planStatus", "active")
			if targetPlanSpec.MonthlyPriceNGN == 0 && targetPlanSpec.IsDefault {
				u.Set("planPeriodEnd", "")
			} else if payload.PlanPeriodEnd != nil && *payload.PlanPeriodEnd != "" {
				if parsed, parseErr := time.Parse(time.RFC3339, *payload.PlanPeriodEnd); parseErr == nil {
					u.Set("planPeriodEnd", parsed)
				} else if parsed, parseErr := time.Parse("2006-01-02", *payload.PlanPeriodEnd); parseErr == nil {
					u.Set("planPeriodEnd", parsed)
				}
			} else if u.GetDateTime("planPeriodEnd").IsZero() {
				u.Set("planPeriodEnd", time.Now().AddDate(0, 0, 30))
			}
		}
		if payload.BoostCredits != nil {
			u.Set("boostCredits", *payload.BoostCredits)
		}
		if payload.VerificationTier != nil {
			u.Set("verificationTier", *payload.VerificationTier)
			if *payload.VerificationTier >= 1 {
				u.Set("verificationExpiresAt", time.Now().AddDate(1, 0, 0))
			} else {
				u.Set("verificationExpiresAt", "")
			}
		}

		pausedCount := 0
		reason := ""
		if payload.Suspended != nil {
			u.Set("suspended", *payload.Suspended)
			if *payload.Suspended {
				if payload.SuspendedReason != nil {
					reason = strings.TrimSpace(*payload.SuspendedReason)
					u.Set("suspendedReason", reason)
				}
				active, _ := app.FindRecordsByFilter("listings", "seller = {:s} && status = 'active'", "", 0, 0, dbx.Params{"s": u.Id})
				for _, l := range active {
					l.Set("status", "paused")
					if app.SaveNoValidate(l) == nil {
						pausedCount++
					}
				}
				createNotification(app, u.Id, "system", "Account suspended", reason, "/dashboard")
			} else {
				u.Set("suspendedReason", "")
				createNotification(app, u.Id, "system", "Account reinstated", "Your account suspension has been lifted.", "/dashboard")
			}
		}

		if err := app.Save(u); err != nil {
			return e.InternalServerError("Failed to update user.", err)
		}

		after := map[string]any{
			"role":             u.GetString("role"),
			"plan":             u.GetString("plan"),
			"planStatus":       u.GetString("planStatus"),
			"planPeriodEnd":    u.GetDateTime("planPeriodEnd").String(),
			"boostCredits":     u.GetInt("boostCredits"),
			"verificationTier": u.GetInt("verificationTier"),
			"suspended":        u.GetBool("suspended"),
			"suspendedReason":  u.GetString("suspendedReason"),
			"pausedListings":   pausedCount,
		}
		action := "user.updated"
		if payload.Suspended != nil {
			if *payload.Suspended {
				action = "user.suspended"
			} else {
				action = "user.unsuspended"
			}
		}
		logAdminAction(app, e, auditEntry{
			Action:     action,
			TargetType: "user",
			TargetID:   u.Id,
			Summary:    fmt.Sprintf("Updated user %s", u.GetString("email")),
			Reason:     reason,
			Before:     before,
			After:      after,
		})
		return e.JSON(http.StatusOK, map[string]any{
			"id":        u.Id,
			"role":      u.GetString("role"),
			"suspended": u.GetBool("suspended"),
			"plan":      u.GetString("plan"),
		})
	})

	// Billing events ledger
	group.GET("/billing", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 20, "-created", map[string]bool{
			"-created": true, "created": true, "-amount": true, "amount": true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if kind := strings.TrimSpace(q.Get("kind")); kind != "" && kind != "all" {
			filters = append(filters, "kind = {:kind}")
			params["kind"] = kind
		}
		if st := strings.TrimSpace(q.Get("status")); st != "" && st != "all" {
			filters = append(filters, "status = {:status}")
			params["status"] = st
		}
		if pp.Q != "" {
			filters = append(filters, "(reference ~ {:q} || note ~ {:q} || plan ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "billing_events", filter, params)
		records, err := app.FindRecordsByFilter("billing_events", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load billing events.", err)
		}

		userIDs := make([]string, 0, len(records))
		for _, r := range records {
			userIDs = append(userIDs, r.GetString("user"))
		}
		usersMap := loadRecordsMap(app, "users", userIDs)

		out := make([]map[string]any, 0, len(records))
		for _, r := range records {
			userEmail := ""
			if u := usersMap[r.GetString("user")]; u != nil {
				userEmail = u.GetString("email")
			}
			out = append(out, map[string]any{
				"id":        r.Id,
				"user":      r.GetString("user"),
				"userEmail": userEmail,
				"kind":      r.GetString("kind"),
				"plan":      r.GetString("plan"),
				"amount":    r.GetInt("amount"),
				"currency":  r.GetString("currency"),
				"status":    r.GetString("status"),
				"reference": r.GetString("reference"),
				"note":      r.GetString("note"),
				"created":   r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
	})

	// Boosts ledger
	group.GET("/boosts", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 20, "-created", map[string]bool{
			"-created": true, "created": true, "-endsAt": true, "endsAt": true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if st := strings.TrimSpace(q.Get("status")); st != "" && st != "all" {
			filters = append(filters, "status = {:status}")
			params["status"] = st
		}
		if src := strings.TrimSpace(q.Get("source")); src != "" && src != "all" {
			filters = append(filters, "source = {:source}")
			params["source"] = src
		}
		filter := joinAnd(filters)

		total := countRecords(app, "boosts", filter, params)
		records, err := app.FindRecordsByFilter("boosts", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load boosts.", err)
		}

		userIDs := make([]string, 0, len(records))
		listingIDs := make([]string, 0, len(records))
		for _, r := range records {
			userIDs = append(userIDs, r.GetString("user"))
			listingIDs = append(listingIDs, r.GetString("listing"))
		}
		usersMap := loadRecordsMap(app, "users", userIDs)
		listingsMap := loadRecordsMap(app, "listings", listingIDs)

		out := make([]map[string]any, 0, len(records))
		for _, r := range records {
			userEmail, listingTitle := "", ""
			if u := usersMap[r.GetString("user")]; u != nil {
				userEmail = u.GetString("email")
			}
			if l := listingsMap[r.GetString("listing")]; l != nil {
				listingTitle = l.GetString("title")
			}
			out = append(out, map[string]any{
				"id":           r.Id,
				"listing":      r.GetString("listing"),
				"listingTitle": listingTitle,
				"user":         r.GetString("user"),
				"userEmail":    userEmail,
				"days":         r.GetInt("days"),
				"source":       r.GetString("source"),
				"status":       r.GetString("status"),
				"amountPaid":   r.GetInt("amountPaid"),
				"startsAt":     r.GetDateTime("startsAt").String(),
				"endsAt":       r.GetDateTime("endsAt").String(),
				"created":      r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
	})

	// Outbound payment-link health & click log aggregation
	group.GET("/links", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 20, "-outboundClicks", map[string]bool{
			"-outboundClicks": true, "-created": true,
		})
		q := e.Request.URL.Query()
		filters := []string{"paymentLink != ''"}
		params := dbx.Params{}
		if q.Get("disabled") == "1" {
			filters = append(filters, "paymentLinkDisabled = true")
		} else if q.Get("disabled") == "0" {
			filters = append(filters, "paymentLinkDisabled = false")
		}
		if pp.Q != "" {
			filters = append(filters, "(title ~ {:q} || paymentLink ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "listings", filter, params)
		listings, err := app.FindRecordsByFilter("listings", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load payment links.", err)
		}

		sellerIDs := make([]string, 0, len(listings))
		for _, l := range listings {
			sellerIDs = append(sellerIDs, l.GetString("seller"))
		}
		usersMap := loadRecordsMap(app, "users", sellerIDs)

		// Domain aggregation from recent clicks
		clicks, _ := app.FindRecordsByFilter("outbound_clicks", "", "-created", 500, 0)
		domainCounts := map[string]int{}
		for _, c := range clicks {
			d := strings.ToLower(c.GetString("destinationDomain"))
			if d != "" {
				domainCounts[d]++
			}
		}
		type domainStat struct {
			Domain string `json:"domain"`
			Clicks int    `json:"clicks"`
		}
		topDomains := make([]domainStat, 0, len(domainCounts))
		for d, cnt := range domainCounts {
			topDomains = append(topDomains, domainStat{Domain: d, Clicks: cnt})
		}
		sort.Slice(topDomains, func(i, j int) bool { return topDomains[i].Clicks > topDomains[j].Clicks })
		if len(topDomains) > 8 {
			topDomains = topDomains[:8]
		}

		reports, _ := app.FindRecordsByFilter("reports", "targetType = 'link' || reason = 'unsafe_link'", "", 0, 0)
		reportCountByListing := map[string]int{}
		for _, r := range reports {
			reportCountByListing[r.GetString("targetId")]++
		}

		out := make([]map[string]any, 0, len(listings))
		for _, l := range listings {
			sellerEmail := ""
			if u := usersMap[l.GetString("seller")]; u != nil {
				sellerEmail = u.GetString("email")
			}
			out = append(out, map[string]any{
				"id":                        l.Id,
				"title":                     l.GetString("title"),
				"status":                    l.GetString("status"),
				"seller":                    l.GetString("seller"),
				"sellerEmail":               sellerEmail,
				"paymentLink":               l.GetString("paymentLink"),
				"paymentLinkDisabled":       l.GetBool("paymentLinkDisabled"),
				"paymentLinkDisabledReason": l.GetString("paymentLinkDisabledReason"),
				"outboundClicks":            l.GetInt("outboundClicks"),
				"linkReports":               reportCountByListing[l.Id],
				"created":                   l.GetDateTime("created").String(),
			})
		}

		resp := paginatedResponse(out, pp, total)
		resp["topDomains"] = topDomains
		return e.JSON(http.StatusOK, resp)
	})

	// Immutable audit log
	group.GET("/audit", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 25, "-created", map[string]bool{
			"-created": true, "created": true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if action := strings.TrimSpace(q.Get("action")); action != "" && action != "all" {
			filters = append(filters, "action ~ {:action}")
			params["action"] = action
		}
		if tt := strings.TrimSpace(q.Get("targetType")); tt != "" && tt != "all" {
			filters = append(filters, "targetType = {:targetType}")
			params["targetType"] = tt
		}
		if tid := strings.TrimSpace(q.Get("targetId")); tid != "" {
			filters = append(filters, "targetId = {:targetId}")
			params["targetId"] = tid
		}
		if pp.Q != "" {
			filters = append(filters, "(summary ~ {:q} || reason ~ {:q} || actorEmail ~ {:q} || targetId ~ {:q} || action ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "admin_audit_logs", filter, params)
		records, err := app.FindRecordsByFilter("admin_audit_logs", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load audit logs.", err)
		}

		out := make([]map[string]any, 0, len(records))
		for _, r := range records {
			var before, after any
			_ = r.UnmarshalJSONField("before", &before)
			_ = r.UnmarshalJSONField("after", &after)
			out = append(out, map[string]any{
				"id":         r.Id,
				"actor":      r.GetString("actor"),
				"actorEmail": r.GetString("actorEmail"),
				"action":     r.GetString("action"),
				"targetType": r.GetString("targetType"),
				"targetId":   r.GetString("targetId"),
				"summary":    r.GetString("summary"),
				"reason":     r.GetString("reason"),
				"before":     before,
				"after":      after,
				"created":    r.GetDateTime("created").String(),
			})
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
	})
}
