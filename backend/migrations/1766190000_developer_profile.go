package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Adds the developer profile fields to the users auth collection.
func init() {
	fields := []core.Field{
		&core.TextField{Name: "headline", Max: 120},
		&core.TextField{Name: "bio", Max: 2000},
		&core.JSONField{Name: "skills", MaxSize: 5000},
		&core.JSONField{Name: "links", MaxSize: 5000},
		&core.TextField{Name: "location", Max: 120},
		&core.TextField{Name: "timezone", Max: 64},
		&core.TextField{Name: "responseTime", Max: 60},
		&core.BoolField{Name: "openToCollaborate"},
	}

	m.Register(func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}

		for _, field := range fields {
			if users.Fields.GetByName(field.GetName()) == nil {
				users.Fields.Add(field)
			}
		}

		return app.Save(users)
	}, func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}

		for _, field := range fields {
			users.Fields.RemoveByName(field.GetName())
		}

		return app.Save(users)
	})
}
