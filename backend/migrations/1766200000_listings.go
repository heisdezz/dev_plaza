package migrations

import (
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/types"
	m "github.com/pocketbase/pocketbase/migrations"
)

// Creates the listings collection (codebases and apps) with seller-owned
// CRUD rules and public visibility for active listings only.
func init() {
	m.Register(func(app core.App) error {
		users, err := app.FindCollectionByNameOrId("users")
		if err != nil {
			return err
		}

		listings := core.NewBaseCollection("listings")

		ownerRule := "seller = @request.auth.id"
		activeRule := "status = \"active\""
		listings.ListRule = types.Pointer(activeRule + " || " + ownerRule)
		listings.ViewRule = types.Pointer(activeRule + " || " + ownerRule)
		listings.CreateRule = types.Pointer("@request.auth.id != \"\" && " + ownerRule)
		listings.UpdateRule = types.Pointer(ownerRule)
		listings.DeleteRule = types.Pointer(ownerRule)

		listings.Fields.Add(&core.RelationField{
			Name:         "seller",
			CollectionId: users.Id,
			MaxSelect:    1,
			Required:     true,
		})

		// Basics
		listings.Fields.Add(&core.TextField{Name: "title", Max: 200, Required: true})
		listings.Fields.Add(&core.TextField{Name: "summary", Max: 500})
		listings.Fields.Add(&core.TextField{Name: "description", Max: 20000})
		listings.Fields.Add(&core.SelectField{
			Name:     "type",
			Values:   []string{"codebase", "app"},
			Required: true,
		})
		listings.Fields.Add(&core.SelectField{
			Name: "category",
			Values: []string{
				"saas-boilerplate",
				"starter-kit",
				"template",
				"ui-kit",
				"library",
				"complete-app",
				"mobile-app",
				"other",
			},
		})
		listings.Fields.Add(&core.JSONField{Name: "tags", MaxSize: 5000})
		listings.Fields.Add(&core.JSONField{Name: "stack", MaxSize: 5000})

		// Pricing
		listings.Fields.Add(&core.NumberField{Name: "price", Min: types.Pointer(0.0)})
		listings.Fields.Add(&core.TextField{Name: "currency", Max: 8})
		listings.Fields.Add(&core.BoolField{Name: "contactForPrice"})
		listings.Fields.Add(&core.SelectField{
			Name:   "saleModel",
			Values: []string{"exclusive", "multi-buyer-licence", "contact"},
		})

		// Technical
		listings.Fields.Add(&core.URLField{Name: "demoUrl"})
		listings.Fields.Add(&core.URLField{Name: "repoUrl"})
		listings.Fields.Add(&core.FileField{
			Name:      "images",
			MaxSelect: 5,
			MaxSize:   5 * 1024 * 1024,
			MimeTypes: []string{"image/jpeg", "image/png", "image/webp", "image/gif"},
		})
		listings.Fields.Add(&core.TextField{Name: "setupNotes", Max: 5000})

		// Rights and handover
		listings.Fields.Add(&core.BoolField{Name: "ownershipDeclaration"})
		listings.Fields.Add(&core.TextField{Name: "licenceTerms", Max: 5000})
		listings.Fields.Add(&core.TextField{Name: "includedAssets", Max: 5000})
		listings.Fields.Add(&core.TextField{Name: "handoverMethod", Max: 2000})
		listings.Fields.Add(&core.TextField{Name: "supportTerms", Max: 2000})
		listings.Fields.Add(&core.TextField{Name: "refundPolicy", Max: 2000})

		// Live app metrics (optional, self-reported)
		listings.Fields.Add(&core.NumberField{Name: "monthlyRevenue", Min: types.Pointer(0.0)})
		listings.Fields.Add(&core.NumberField{Name: "monthlyCosts", Min: types.Pointer(0.0)})
		listings.Fields.Add(&core.NumberField{Name: "monthlyTraffic", Min: types.Pointer(0.0)})
		listings.Fields.Add(&core.TextField{Name: "reasonForSelling", Max: 2000})

		// Checkout and contact
		listings.Fields.Add(&core.URLField{Name: "paymentLink"})
		listings.Fields.Add(&core.BoolField{Name: "contactForPayment"})
		listings.Fields.Add(&core.URLField{Name: "contactLink"})

		// Lifecycle
		listings.Fields.Add(&core.SelectField{
			Name:   "status",
			Values: []string{"draft", "in_review", "active", "paused", "sold", "expired", "removed"},
		})
		listings.Fields.Add(&core.NumberField{Name: "views", Min: types.Pointer(0.0)})
		listings.Fields.Add(&core.AutodateField{Name: "created", OnCreate: true})
		listings.Fields.Add(&core.AutodateField{Name: "updated", OnCreate: true, OnUpdate: true})

		listings.AddIndex("idx_listings_seller", false, "seller", "")
		listings.AddIndex("idx_listings_status", false, "status", "")
		listings.AddIndex("idx_listings_type", false, "type", "")

		return app.Save(listings)
	}, func(app core.App) error {
		listings, err := app.FindCollectionByNameOrId("listings")
		if err != nil {
			return nil // already removed
		}
		return app.Delete(listings)
	})
}
