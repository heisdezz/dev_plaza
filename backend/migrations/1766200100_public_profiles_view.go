package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Exposes only public developer profile fields through a read-only SQL view,
// keeping private users data (email, phone, password hash, token key) out of
// public API responses.
func init() {
	m.Register(func(app core.App) error {
		profiles := core.NewViewCollection("public_profiles")
		profiles.ViewQuery = "SELECT id, name, avatar, headline, bio, skills, links, location, timezone, responseTime, openToCollaborate, created FROM users"
		profiles.ListRule = types.Pointer("")
		profiles.ViewRule = types.Pointer("")

		// Fields are generated from the query on save; explicit definitions
		// would be overwritten.
		return app.Save(profiles)
	}, func(app core.App) error {
		profiles, err := app.FindCollectionByNameOrId("public_profiles")
		if err != nil {
			return nil // already removed
		}
		return app.Delete(profiles)
	})
}
