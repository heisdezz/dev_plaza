package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Adds the standard created/updated autodate fields to phone_otps so they can
// be used for sorting and rate limiting.
func init() {
	m.Register(func(app core.App) error {
		otps, err := app.FindCollectionByNameOrId("phone_otps")
		if err != nil {
			return err
		}

		if otps.Fields.GetByName("created") == nil {
			otps.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
		}
		if otps.Fields.GetByName("updated") == nil {
			otps.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})
		}

		return app.Save(otps)
	}, func(app core.App) error {
		otps, err := app.FindCollectionByNameOrId("phone_otps")
		if err != nil {
			return err
		}
		otps.Fields.RemoveByName("created")
		otps.Fields.RemoveByName("updated")
		return app.Save(otps)
	})
}
