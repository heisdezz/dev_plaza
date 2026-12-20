package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Adds admin_audit_logs, actor tracking fields (reviewedBy/resolvedBy),
// report appeal fields, and indexes used by the Admin Dashboard queues.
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

		// 1. Immutable admin audit log (accessed solely via admin API routes)
		if _, err := app.FindCollectionByNameOrId("admin_audit_logs"); err != nil {
			c := core.NewBaseCollection("admin_audit_logs")
			c.ListRule = nil
			c.ViewRule = nil
			c.CreateRule = nil
			c.UpdateRule = nil
			c.DeleteRule = nil

			c.Fields.Add(&core.RelationField{Name: "actor", CollectionId: users.Id, MaxSelect: 1})
			c.Fields.Add(&core.TextField{Name: "actorEmail", Max: 255})
			c.Fields.Add(&core.TextField{Name: "action", Max: 120, Required: true})
			c.Fields.Add(&core.TextField{Name: "targetType", Max: 40, Required: true})
			c.Fields.Add(&core.TextField{Name: "targetId", Max: 120, Required: true})
			c.Fields.Add(&core.TextField{Name: "summary", Max: 500})
			c.Fields.Add(&core.TextField{Name: "reason", Max: 2000})
			c.Fields.Add(&core.JSONField{Name: "before", MaxSize: 8000})
			c.Fields.Add(&core.JSONField{Name: "after", MaxSize: 8000})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})

			c.AddIndex("idx_audit_action", false, "action", "")
			c.AddIndex("idx_audit_target", false, "targetType, targetId", "")
			c.AddIndex("idx_audit_actor", false, "actor", "")
			c.AddIndex("idx_audit_created", false, "created", "")

			if err := app.Save(c); err != nil {
				return err
			}
		}

		// 2. Extend badge_applications with reviewedBy
		if badgeApps, err := app.FindCollectionByNameOrId("badge_applications"); err == nil {
			addField(badgeApps, &core.RelationField{Name: "reviewedBy", CollectionId: users.Id, MaxSelect: 1})
			badgeApps.AddIndex("idx_badge_apps_status_created", false, "status, created", "")
			if err := app.Save(badgeApps); err != nil {
				return err
			}
		}

		// 3. Extend reports with resolvedBy + appeal fields
		if reports, err := app.FindCollectionByNameOrId("reports"); err == nil {
			addField(reports, &core.RelationField{Name: "resolvedBy", CollectionId: users.Id, MaxSelect: 1})
			addField(reports, &core.SelectField{Name: "appealStatus", Values: []string{"none", "pending", "upheld", "rejected"}, MaxSelect: 1})
			addField(reports, &core.TextField{Name: "appealNote", Max: 2000})
			addField(reports, &core.DateField{Name: "appealedAt"})
			reports.AddIndex("idx_reports_status_sev_created", false, "status, severity, created", "")
			if err := app.Save(reports); err != nil {
				return err
			}
		}

		// 4. Add helpful indexes for admin queues & analytics
		if verifs, err := app.FindCollectionByNameOrId("verification_applications"); err == nil {
			verifs.AddIndex("idx_verif_apps_status_created", false, "status, created", "")
			if err := app.Save(verifs); err != nil {
				return err
			}
		}

		if listings, err := app.FindCollectionByNameOrId("listings"); err == nil {
			listings.AddIndex("idx_listings_status_featured_created", false, "status, featured, created", "")
			if err := app.Save(listings); err != nil {
				return err
			}
		}

		if billing, err := app.FindCollectionByNameOrId("billing_events"); err == nil {
			billing.AddIndex("idx_billing_kind_status_created", false, "kind, status, created", "")
			if err := app.Save(billing); err != nil {
				return err
			}
		}

		if clicks, err := app.FindCollectionByNameOrId("outbound_clicks"); err == nil {
			clicks.AddIndex("idx_outbound_listing_created", false, "listing, created", "")
			clicks.AddIndex("idx_outbound_domain_created", false, "destinationDomain, created", "")
			if err := app.Save(clicks); err != nil {
				return err
			}
		}

		return nil
	}, func(app core.App) error {
		if c, err := app.FindCollectionByNameOrId("admin_audit_logs"); err == nil {
			_ = app.Delete(c)
		}
		return nil
	})
}
