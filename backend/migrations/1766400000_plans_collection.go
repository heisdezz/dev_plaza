package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
	"github.com/pocketbase/pocketbase/tools/types"

	"dev_plaza/backend/internal/plans"
)

// Adds the admin-managed `plans` collection, seeds default Free/Pro/Studio
// plans, and relaxes `users.plan` from a fixed SelectField to a TextField so
// admins can create and assign custom plans.
func init() {
	m.Register(func(app core.App) error {
		// 1. Create `plans` collection
		var plansCol *core.Collection
		if existing, err := app.FindCollectionByNameOrId("plans"); err == nil {
			plansCol = existing
		} else {
			c := core.NewBaseCollection("plans")
			c.ListRule = types.Pointer("")
			c.ViewRule = types.Pointer("")
			c.CreateRule = nil
			c.UpdateRule = nil
			c.DeleteRule = nil

			c.Fields.Add(&core.TextField{Name: "slug", Max: 64, Required: true})
			c.Fields.Add(&core.TextField{Name: "name", Max: 100, Required: true})
			c.Fields.Add(&core.TextField{Name: "description", Max: 400})
			c.Fields.Add(&core.NumberField{Name: "activeLimit", Min: types.Pointer(1.0), OnlyInt: true, Required: true})
			c.Fields.Add(&core.NumberField{Name: "maxImages", Min: types.Pointer(1.0), OnlyInt: true, Required: true})
			c.Fields.Add(&core.NumberField{Name: "expiryDays", Min: types.Pointer(1.0), OnlyInt: true, Required: true})
			c.Fields.Add(&core.NumberField{Name: "monthlyCredits", Min: types.Pointer(0.0), OnlyInt: true})
			c.Fields.Add(&core.NumberField{Name: "teamSeats", Min: types.Pointer(1.0), OnlyInt: true})
			c.Fields.Add(&core.NumberField{Name: "requiredTier", Min: types.Pointer(0.0), Max: types.Pointer(2.0), OnlyInt: true})
			c.Fields.Add(&core.NumberField{Name: "monthlyPriceNgn", Min: types.Pointer(0.0), OnlyInt: true})
			c.Fields.Add(&core.JSONField{Name: "features", MaxSize: 4000})
			c.Fields.Add(&core.BoolField{Name: "isActive"})
			c.Fields.Add(&core.BoolField{Name: "isDefault"})
			c.Fields.Add(&core.NumberField{Name: "sortOrder", OnlyInt: true})
			c.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
			c.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

			c.AddIndex("idx_plans_slug", true, "slug", "")
			c.AddIndex("idx_plans_active_sort", false, "isActive, sortOrder", "")

			if err := app.Save(c); err != nil {
				return err
			}
			plansCol = c
		}

		// 2. Seed built-in Free, Pro, Studio plans idempotently
		for _, slug := range plans.DefaultOrder {
			if _, err := app.FindFirstRecordByFilter("plans", "slug = {:s}", map[string]any{"s": slug}); err == nil {
				continue
			}
			spec := plans.All[slug]
			rec := core.NewRecord(plansCol)
			rec.Set("slug", spec.ID)
			rec.Set("name", spec.Name)
			rec.Set("description", spec.Description)
			rec.Set("activeLimit", spec.ActiveLimit)
			rec.Set("maxImages", spec.MaxImages)
			rec.Set("expiryDays", spec.ExpiryDays)
			rec.Set("monthlyCredits", spec.MonthlyCredits)
			rec.Set("teamSeats", spec.TeamSeats)
			rec.Set("requiredTier", spec.RequiredTier)
			rec.Set("monthlyPriceNgn", spec.MonthlyPriceNGN)
			rec.Set("features", spec.Features)
			rec.Set("isActive", spec.IsActive)
			rec.Set("isDefault", spec.IsDefault)
			rec.Set("sortOrder", spec.SortOrder)
			if err := app.Save(rec); err != nil {
				return err
			}
		}

		// 3. Relax users.plan from fixed SelectField to TextField so custom slugs work.
		// SQLite forbids dropping a column referenced by a view, so drop
		// public_profiles temporarily and recreate it immediately afterward.
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		if existing := users.Fields.GetByName("plan"); existing != nil {
			if existing.Type() == core.FieldTypeSelect {
				// Preserve existing user plan assignments across the column replacement.
				savedPlans := map[string]string{}
				if rows, findErr := app.FindAllRecords("users"); findErr == nil {
					for _, u := range rows {
						if p := u.GetString("plan"); p != "" {
							savedPlans[u.Id] = p
						}
					}
				}
				if _, dropErr := app.DB().NewQuery("DROP VIEW IF EXISTS public_profiles").Execute(); dropErr != nil {
					return dropErr
				}
				users.Fields.RemoveByName("plan")
				users.Fields.Add(&core.TextField{Name: "plan", Max: 64})
				if err := app.Save(users); err != nil {
					return err
				}
				for uid, p := range savedPlans {
					_, _ = app.DB().NewQuery("UPDATE users SET plan = {:plan} WHERE id = {:id}").Bind(map[string]any{"plan": p, "id": uid}).Execute()
				}
			}
		}

		// Recreate / ensure public_profiles view remains valid after users field update
		if profiles, err := app.FindCollectionByNameOrId("public_profiles"); err == nil {
			profiles.ViewQuery = "SELECT id, name, avatar, headline, bio, skills, links, location, timezone, responseTime, openToCollaborate, verificationTier, verificationExpiresAt, plan, suspended, created FROM users"
			if err := app.Save(profiles); err != nil {
				return err
			}
		}

		return nil
	}, func(app core.App) error {
		if c, err := app.FindCollectionByNameOrId("plans"); err == nil {
			_ = app.Delete(c)
		}
		return nil
	})
}
