package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"
)

// Adds the remaining MVP Phase 1 schema: trust/monetization fields on users
// and listings, updated public_profiles view, messaging, notifications,
// outbound click tracking, verification & badge applications, reports,
// boosts, and Dev Plaza billing events.
func init() {
	m.Register(func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		addField := func(c *core.Collection, f core.Field) {
			if c.Fields.GetByName(f.GetName()) == nil {
				c.Fields.Add(f)
			}
		}

		// Extend users with role, verification tier, subscription, boost credits, suspension
		addField(users, &core.SelectField{Name: "role", Values: []string{"user", "admin"}, MaxSelect: 1})
		addField(users, &core.NumberField{Name: "verificationTier", Min: types.Pointer(0.0), Max: types.Pointer(2.0), OnlyInt: true})
		addField(users, &core.DateField{Name: "verificationExpiresAt"})
		addField(users, &core.SelectField{Name: "plan", Values: []string{"free", "pro", "studio"}, MaxSelect: 1})
		addField(users, &core.SelectField{Name: "planStatus", Values: []string{"active", "grace", "canceled"}, MaxSelect: 1})
		addField(users, &core.DateField{Name: "planPeriodEnd"})
		addField(users, &core.NumberField{Name: "boostCredits", Min: types.Pointer(0.0), OnlyInt: true})
		addField(users, &core.BoolField{Name: "suspended"})
		addField(users, &core.TextField{Name: "suspendedReason", Max: 500})
		if err := app.Save(users); err != nil {
			return err
		}

		// Extend listings with badges, expiry, link safety, boosts, analytics, moderation
		listings, err := app.FindCollectionByNameOrId("listings")
		if err != nil {
			return err
		}
		addField(listings, &core.JSONField{Name: "badges", MaxSize: 2000})
		addField(listings, &core.DateField{Name: "badgesVerifiedAt"})
		addField(listings, &core.NumberField{Name: "badgeVersion", Min: types.Pointer(0.0), OnlyInt: true})
		addField(listings, &core.DateField{Name: "expiresAt"})
		addField(listings, &core.BoolField{Name: "paymentLinkDisabled"})
		addField(listings, &core.TextField{Name: "paymentLinkDisabledReason", Max: 500})
		addField(listings, &core.BoolField{Name: "isBoosted"})
		addField(listings, &core.DateField{Name: "boostExpiresAt"})
		addField(listings, &core.SelectField{Name: "sponsoredLabel", Values: []string{"sponsored", "featured"}, MaxSelect: 1})
		addField(listings, &core.BoolField{Name: "featured"})
		addField(listings, &core.NumberField{Name: "uniqueViews", Min: types.Pointer(0.0), OnlyInt: true})
		addField(listings, &core.NumberField{Name: "outboundClicks", Min: types.Pointer(0.0), OnlyInt: true})
		addField(listings, &core.TextField{Name: "flaggedReason", Max: 1000})
		addField(listings, &core.TextField{Name: "autoCheckNotes", Max: 2000})
		addField(listings, &core.URLField{Name: "videoUrl"})
		addField(listings, &core.DateField{Name: "soldAt"})
		if err := app.Save(listings); err != nil {
			return err
		}

		// Update public_profiles view to include safe verification/plan/suspension fields
		profiles, err := app.FindCollectionByNameOrId("public_profiles")
		if err != nil {
			return err
		}
		profiles.ViewQuery = "SELECT id, name, avatar, headline, bio, skills, links, location, timezone, responseTime, openToCollaborate, verificationTier, verificationExpiresAt, plan, suspended, created FROM users"
		profiles.ListRule = types.Pointer("")
		profiles.ViewRule = types.Pointer("")
		if err := app.Save(profiles); err != nil {
			return err
		}

		ensureBase := func(name string, configure func(c *core.Collection)) (*core.Collection, error) {
			if existing, findErr := app.FindCollectionByNameOrId(name); findErr == nil {
				return existing, nil
			}
			c := core.NewBaseCollection(name)
			configure(c)
			if err := app.Save(c); err != nil {
				return nil, err
			}
			return c, nil
		}

		// 1. Messaging threads
		threads, err := ensureBase("threads", func(c *core.Collection) {
			participantRule := "participants.id ?= @request.auth.id"
			c.ListRule = types.Pointer(participantRule)
			c.ViewRule = types.Pointer(participantRule)
			c.CreateRule = types.Pointer("@request.auth.id != \"\" && " + participantRule)
			c.UpdateRule = types.Pointer(participantRule)
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "listing", CollectionId: listings.Id, MaxSelect: 1})
			c.Fields.Add(&core.RelationField{Name: "participants", CollectionId: users.Id, MaxSelect: 2, MinSelect: 2, Required: true})
			c.Fields.Add(&core.TextField{Name: "subject", Max: 200})
			c.Fields.Add(&core.DateField{Name: "lastMessageAt"})
			c.Fields.Add(&core.TextField{Name: "lastMessagePreview", Max: 300})
			c.Fields.Add(&core.RelationField{Name: "blockedBy", CollectionId: users.Id, MaxSelect: 1})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
			c.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

			c.AddIndex("idx_threads_listing", false, "listing", "")
			c.AddIndex("idx_threads_last_msg", false, "lastMessageAt", "")
		})
		if err != nil {
			return err
		}

		// 2. Messages (text & links only; no attachments in MVP)
		if _, err := ensureBase("messages", func(c *core.Collection) {
			threadAccess := "thread.participants.id ?= @request.auth.id"
			c.ListRule = types.Pointer(threadAccess)
			c.ViewRule = types.Pointer(threadAccess)
			c.CreateRule = types.Pointer("@request.auth.id != \"\" && sender = @request.auth.id && " + threadAccess)
			c.UpdateRule = types.Pointer(threadAccess)
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "thread", CollectionId: threads.Id, MaxSelect: 1, Required: true, CascadeDelete: true})
			c.Fields.Add(&core.RelationField{Name: "sender", CollectionId: users.Id, MaxSelect: 1, Required: true})
			c.Fields.Add(&core.TextField{Name: "body", Max: 5000, Required: true})
			c.Fields.Add(&core.JSONField{Name: "readBy", MaxSize: 1000})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
			c.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

			c.AddIndex("idx_messages_thread", false, "thread", "")
		}); err != nil {
			return err
		}

		// 3. Notifications
		if _, err := ensureBase("notifications", func(c *core.Collection) {
			ownerRule := "user = @request.auth.id"
			c.ListRule = types.Pointer(ownerRule)
			c.ViewRule = types.Pointer(ownerRule)
			c.CreateRule = nil // server-created only
			c.UpdateRule = types.Pointer(ownerRule)
			c.DeleteRule = types.Pointer(ownerRule)

			c.Fields.Add(&core.RelationField{Name: "user", CollectionId: users.Id, MaxSelect: 1, Required: true, CascadeDelete: true})
			c.Fields.Add(&core.SelectField{Name: "type", Values: []string{"message", "listing", "verification", "badge", "billing", "boost", "report", "system"}, MaxSelect: 1})
			c.Fields.Add(&core.TextField{Name: "title", Max: 200, Required: true})
			c.Fields.Add(&core.TextField{Name: "body", Max: 1000})
			c.Fields.Add(&core.TextField{Name: "link", Max: 300})
			c.Fields.Add(&core.BoolField{Name: "read"})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
			c.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

			c.AddIndex("idx_notifications_user", false, "user", "")
			c.AddIndex("idx_notifications_read", false, "read", "")
		}); err != nil {
			return err
		}

		// 4. Outbound clicks (logs redirect metadata only; NEVER payment details)
		if _, err := ensureBase("outbound_clicks", func(c *core.Collection) {
			c.ListRule = types.Pointer("listing.seller = @request.auth.id || buyer = @request.auth.id")
			c.ViewRule = types.Pointer("listing.seller = @request.auth.id || buyer = @request.auth.id")
			c.CreateRule = nil // created via tracking endpoint
			c.UpdateRule = nil
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "listing", CollectionId: listings.Id, MaxSelect: 1, Required: true, CascadeDelete: true})
			c.Fields.Add(&core.RelationField{Name: "buyer", CollectionId: users.Id, MaxSelect: 1})
			c.Fields.Add(&core.TextField{Name: "destinationDomain", Max: 255, Required: true})
			c.Fields.Add(&core.URLField{Name: "destinationUrl"})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})

			c.AddIndex("idx_outbound_clicks_listing", false, "listing", "")
		}); err != nil {
			return err
		}

		// 5. Verification applications (Tier 1 & Tier 2)
		if _, err := ensureBase("verification_applications", func(c *core.Collection) {
			ownerRule := "user = @request.auth.id"
			c.ListRule = types.Pointer(ownerRule)
			c.ViewRule = types.Pointer(ownerRule)
			c.CreateRule = types.Pointer("@request.auth.id != \"\" && " + ownerRule)
			c.UpdateRule = nil // reviewed via admin endpoint
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "user", CollectionId: users.Id, MaxSelect: 1, Required: true, CascadeDelete: true})
			c.Fields.Add(&core.NumberField{Name: "tier", Min: types.Pointer(1.0), Max: types.Pointer(2.0), OnlyInt: true, Required: true})
			c.Fields.Add(&core.SelectField{Name: "status", Values: []string{"pending", "approved", "rejected"}, MaxSelect: 1})
			c.Fields.Add(&core.URLField{Name: "workLink"})
			c.Fields.Add(&core.TextField{Name: "businessName", Max: 200})
			c.Fields.Add(&core.TextField{Name: "registrationNumber", Max: 120})
			c.Fields.Add(&core.TextField{Name: "notes", Max: 2000})
			c.Fields.Add(&core.TextField{Name: "documentNote", Max: 500})
			c.Fields.Add(&core.FileField{
				Name:      "documentFile",
				MaxSelect: 1,
				MaxSize:   10 * 1024 * 1024,
				Protected: true,
				MimeTypes: []string{"image/jpeg", "image/png", "image/webp", "application/pdf"},
			})
			c.Fields.Add(&core.BoolField{Name: "feePaid"})
			c.Fields.Add(&core.TextField{Name: "reviewerNote", Max: 1000})
			c.Fields.Add(&core.RelationField{Name: "reviewedBy", CollectionId: users.Id, MaxSelect: 1})
			c.Fields.Add(&core.DateField{Name: "reviewedAt"})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
			c.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

			c.AddIndex("idx_verif_apps_user", false, "user", "")
			c.AddIndex("idx_verif_apps_status", false, "status", "")
		}); err != nil {
			return err
		}

		// 6. Listing badge applications (Ownership, Build, Demo)
		if _, err := ensureBase("badge_applications", func(c *core.Collection) {
			ownerRule := "applicant = @request.auth.id"
			c.ListRule = types.Pointer(ownerRule)
			c.ViewRule = types.Pointer(ownerRule)
			c.CreateRule = types.Pointer("@request.auth.id != \"\" && " + ownerRule)
			c.UpdateRule = nil
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "listing", CollectionId: listings.Id, MaxSelect: 1, Required: true, CascadeDelete: true})
			c.Fields.Add(&core.RelationField{Name: "applicant", CollectionId: users.Id, MaxSelect: 1, Required: true})
			c.Fields.Add(&core.SelectField{Name: "badge", Values: []string{"ownership", "build", "demo"}, MaxSelect: 1, Required: true})
			c.Fields.Add(&core.SelectField{Name: "status", Values: []string{"pending", "approved", "rejected"}, MaxSelect: 1})
			c.Fields.Add(&core.URLField{Name: "evidenceUrl"})
			c.Fields.Add(&core.TextField{Name: "notes", Max: 2000})
			c.Fields.Add(&core.TextField{Name: "reviewerNote", Max: 1000})
			c.Fields.Add(&core.DateField{Name: "reviewedAt"})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
			c.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

			c.AddIndex("idx_badge_apps_listing", false, "listing", "")
			c.AddIndex("idx_badge_apps_status", false, "status", "")
		}); err != nil {
			return err
		}

		// 7. Reports & copyright takedown notices
		if _, err := ensureBase("reports", func(c *core.Collection) {
			c.ListRule = types.Pointer("reporter = @request.auth.id")
			c.ViewRule = types.Pointer("reporter = @request.auth.id")
			c.CreateRule = types.Pointer("") // allow signed-in or guest reports (e.g. copyright/DMCA)
			c.UpdateRule = nil
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "reporter", CollectionId: users.Id, MaxSelect: 1})
			c.Fields.Add(&core.SelectField{Name: "targetType", Values: []string{"listing", "message", "user", "link"}, MaxSelect: 1, Required: true})
			c.Fields.Add(&core.TextField{Name: "targetId", Max: 120, Required: true})
			c.Fields.Add(&core.SelectField{
				Name:      "reason",
				Values:    []string{"stolen_code", "scam", "misleading", "unsafe_link", "prohibited", "spam", "copyright", "other"},
				MaxSelect: 1,
				Required:  true,
			})
			c.Fields.Add(&core.TextField{Name: "details", Max: 4000, Required: true})
			c.Fields.Add(&core.EmailField{Name: "contactEmail"})
			c.Fields.Add(&core.SelectField{Name: "status", Values: []string{"open", "reviewing", "resolved", "dismissed"}, MaxSelect: 1})
			c.Fields.Add(&core.SelectField{Name: "severity", Values: []string{"normal", "urgent"}, MaxSelect: 1})
			c.Fields.Add(&core.TextField{Name: "resolution", Max: 2000})
			c.Fields.Add(&core.DateField{Name: "resolvedAt"})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
			c.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

			c.AddIndex("idx_reports_status", false, "status", "")
			c.AddIndex("idx_reports_target", false, "targetType, targetId", "")
		}); err != nil {
			return err
		}

		// 8. Listing boosts
		if _, err := ensureBase("boosts", func(c *core.Collection) {
			c.ListRule = types.Pointer("user = @request.auth.id")
			c.ViewRule = types.Pointer("user = @request.auth.id")
			c.CreateRule = nil // created via boost endpoint
			c.UpdateRule = nil
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "listing", CollectionId: listings.Id, MaxSelect: 1, Required: true, CascadeDelete: true})
			c.Fields.Add(&core.RelationField{Name: "user", CollectionId: users.Id, MaxSelect: 1, Required: true})
			c.Fields.Add(&core.NumberField{Name: "days", Min: types.Pointer(1.0), OnlyInt: true, Required: true})
			c.Fields.Add(&core.SelectField{Name: "source", Values: []string{"credit", "purchase"}, MaxSelect: 1})
			c.Fields.Add(&core.SelectField{Name: "status", Values: []string{"active", "expired", "forfeited"}, MaxSelect: 1})
			c.Fields.Add(&core.DateField{Name: "startsAt"})
			c.Fields.Add(&core.DateField{Name: "endsAt"})
			c.Fields.Add(&core.NumberField{Name: "amountPaid", Min: types.Pointer(0.0)})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
			c.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

			c.AddIndex("idx_boosts_listing", false, "listing", "")
			c.AddIndex("idx_boosts_user", false, "user", "")
		}); err != nil {
			return err
		}

		// 9. Dev Plaza fee billing events (strictly separate from buyer-seller sales)
		if _, err := ensureBase("billing_events", func(c *core.Collection) {
			c.ListRule = types.Pointer("user = @request.auth.id")
			c.ViewRule = types.Pointer("user = @request.auth.id")
			c.CreateRule = nil
			c.UpdateRule = nil
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "user", CollectionId: users.Id, MaxSelect: 1, Required: true})
			c.Fields.Add(&core.SelectField{Name: "kind", Values: []string{"subscription", "boost", "verification"}, MaxSelect: 1, Required: true})
			c.Fields.Add(&core.TextField{Name: "plan", Max: 40})
			c.Fields.Add(&core.NumberField{Name: "amount", Min: types.Pointer(0.0)})
			c.Fields.Add(&core.TextField{Name: "currency", Max: 8})
			c.Fields.Add(&core.SelectField{Name: "status", Values: []string{"paid", "failed", "canceled"}, MaxSelect: 1})
			c.Fields.Add(&core.TextField{Name: "reference", Max: 120})
			c.Fields.Add(&core.TextField{Name: "note", Max: 300})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})

			c.AddIndex("idx_billing_events_user", false, "user", "")
		}); err != nil {
			return err
		}

		return nil
	}, func(app core.App) error {
		// Rollback created collections (in reverse dependency order)
		for _, name := range []string{
			"billing_events",
			"boosts",
			"reports",
			"badge_applications",
			"verification_applications",
			"outbound_clicks",
			"notifications",
			"messages",
			"threads",
		} {
			if c, err := app.FindCollectionByNameOrId(name); err == nil {
				_ = app.Delete(c)
			}
		}

		// Restore original public_profiles view
		if profiles, err := app.FindCollectionByNameOrId("public_profiles"); err == nil {
			profiles.ViewQuery = "SELECT id, name, avatar, headline, bio, skills, links, location, timezone, responseTime, openToCollaborate, created FROM users"
			_ = app.Save(profiles)
		}

		return nil
	})
}
