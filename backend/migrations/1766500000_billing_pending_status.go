package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Adds "pending" to `billing_events.status` so in-flight Paystack checkouts
// are tracked accurately instead of appearing as "failed", and migrates any
// existing "Pending ..." rows that were mistakenly stored with status "failed".
func init() {
	m.Register(func(app core.App) error {
		col, err := app.FindCollectionByNameOrId("billing_events")
		if err != nil {
			return nil
		}
		if field, ok := col.Fields.GetByName("status").(*core.SelectField); ok {
			hasPending := false
			for _, v := range field.Values {
				if v == "pending" {
					hasPending = true
					break
				}
			}
			if !hasPending {
				field.Values = []string{"paid", "pending", "failed", "canceled"}
				if err := app.Save(col); err != nil {
					return err
				}
			}
		}

		// Backfill previously recorded in-flight checkouts that used "failed".
		if recs, err := app.FindRecordsByFilter("billing_events", "status = 'failed' && note ~ 'Pending '", "", 500, 0); err == nil {
			for _, r := range recs {
				r.Set("status", "pending")
				_ = app.Save(r)
			}
		}
		return nil
	}, func(app core.App) error {
		col, err := app.FindCollectionByNameOrId("billing_events")
		if err != nil {
			return nil
		}
		if recs, err := app.FindRecordsByFilter("billing_events", "status = 'pending'", "", 500, 0); err == nil {
			for _, r := range recs {
				r.Set("status", "failed")
				_ = app.Save(r)
			}
		}
		if field, ok := col.Fields.GetByName("status").(*core.SelectField); ok {
			field.Values = []string{"paid", "failed", "canceled"}
			return app.Save(col)
		}
		return nil
	})
}
