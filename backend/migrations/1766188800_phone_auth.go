package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Extends the built-in users auth collection with phone fields and creates
// the phone_otps collection used by the custom phone OTP endpoints.
func init() {
	m.Register(func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}

		if users.Fields.GetByName("phone") == nil {
			users.Fields.Add(&core.TextField{Name: "phone", Max: 30})
		}
		if users.Fields.GetByName("phoneVerified") == nil {
			users.Fields.Add(&core.BoolField{Name: "phoneVerified"})
		}
		if err := app.Save(users); err != nil {
			return err
		}

		otps := core.NewBaseCollection("phone_otps")
		otps.Fields.Add(&core.TextField{Name: "phone", Required: true, Max: 30})
		otps.Fields.Add(&core.TextField{Name: "codeHash", Required: true, Max: 100})
		otps.Fields.Add(&core.DateField{Name: "expiresAt", Required: true})
		otps.Fields.Add(&core.NumberField{Name: "attempts"})
		otps.Fields.Add(&core.BoolField{Name: "verified"})
		otps.Fields.Add(&core.RelationField{
			Name:         "user",
			CollectionId: users.Id,
			MaxSelect:    1,
		})
		otps.AddIndex("idx_phone_otps_phone", false, "phone", "")
		otps.AddIndex("idx_phone_otps_expires_at", false, "expiresAt", "")

		return app.Save(otps)
	}, func(app core.App) error {
		otps, err := app.FindCollectionByNameOrId("phone_otps")
		if err == nil {
			if err := app.Delete(otps); err != nil {
				return err
			}
		}

		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}
		users.Fields.RemoveByName("phone")
		users.Fields.RemoveByName("phoneVerified")

		return app.Save(users)
	})
}
