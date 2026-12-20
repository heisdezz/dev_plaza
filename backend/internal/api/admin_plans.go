package api

import (
	"fmt"
	"net/http"
	"regexp"
	"strings"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/router"

	"dev_plaza/backend/internal/plans"
)

var planSlugPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{1,39}$`)

type adminPlanPayload struct {
	Slug            string   `json:"slug"`
	Name            string   `json:"name"`
	Description     string   `json:"description"`
	ActiveLimit     int      `json:"activeLimit"`
	MaxImages       int      `json:"maxImages"`
	ExpiryDays      int      `json:"expiryDays"`
	MonthlyCredits  int      `json:"monthlyCredits"`
	TeamSeats       int      `json:"teamSeats"`
	RequiredTier    int      `json:"requiredTier"`
	MonthlyPriceNGN int      `json:"monthlyPriceNgn"`
	Features        []string `json:"features"`
	IsActive        *bool    `json:"isActive"`
	IsDefault       *bool    `json:"isDefault"`
	SortOrder       *int     `json:"sortOrder"`
}

func validatePlanPayload(p adminPlanPayload, requireSlug bool) (string, error) {
	if requireSlug {
		slug := strings.ToLower(strings.TrimSpace(p.Slug))
		if !planSlugPattern.MatchString(slug) {
			return "", fmt.Errorf("Slug must be 2–40 lowercase letters, numbers, hyphens, or underscores.")
		}
		p.Slug = slug
	}
	if strings.TrimSpace(p.Name) == "" {
		return "", fmt.Errorf("Plan name is required.")
	}
	if p.ActiveLimit < 1 {
		return "", fmt.Errorf("Active listing limit must be at least 1.")
	}
	if p.MaxImages < 1 {
		return "", fmt.Errorf("Max images per listing must be at least 1.")
	}
	if p.ExpiryDays < 1 {
		return "", fmt.Errorf("Expiry days must be at least 1.")
	}
	if p.MonthlyCredits < 0 {
		return "", fmt.Errorf("Monthly boost credits cannot be negative.")
	}
	if p.TeamSeats < 1 {
		return "", fmt.Errorf("Team seats must be at least 1.")
	}
	if p.RequiredTier < 0 || p.RequiredTier > 2 {
		return "", fmt.Errorf("Required verification tier must be 0, 1, or 2.")
	}
	if p.MonthlyPriceNGN < 0 {
		return "", fmt.Errorf("Monthly price cannot be negative.")
	}
	return strings.ToLower(strings.TrimSpace(p.Slug)), nil
}

func cleanFeatures(list []string) []string {
	out := make([]string, 0, len(list))
	for _, f := range list {
		trimmed := strings.TrimSpace(f)
		if trimmed != "" {
			out = append(out, trimmed)
		}
	}
	return out
}

func clearOtherDefaults(app core.App, exceptID string) {
	recs, err := app.FindRecordsByFilter("plans", "isDefault = true && id != {:id}", "", 50, 0, dbx.Params{"id": exceptID})
	if err != nil {
		return
	}
	for _, r := range recs {
		r.Set("isDefault", false)
		_ = app.Save(r)
	}
}

func planRecordJSON(r *core.Record, subscriberCount int) map[string]any {
	spec := plans.RecordToSpec(r)
	return map[string]any{
		"id":              r.Id,
		"slug":            spec.ID,
		"name":            spec.Name,
		"description":     spec.Description,
		"activeLimit":     spec.ActiveLimit,
		"maxImages":       spec.MaxImages,
		"expiryDays":      spec.ExpiryDays,
		"monthlyCredits":  spec.MonthlyCredits,
		"teamSeats":       spec.TeamSeats,
		"requiredTier":    spec.RequiredTier,
		"monthlyPriceNgn": spec.MonthlyPriceNGN,
		"features":        spec.Features,
		"isActive":        spec.IsActive,
		"isDefault":       spec.IsDefault,
		"sortOrder":       spec.SortOrder,
		"subscribers":     subscriberCount,
		"created":         r.GetDateTime("created").String(),
		"updated":         r.GetDateTime("updated").String(),
	}
}

func registerAdminPlanRoutes(group *router.RouterGroup[*core.RequestEvent], app core.App) {
	// List all plans (including inactive) with subscriber counts
	group.GET("/plans", func(e *core.RequestEvent) error {
		pp := parsePageParams(e, 50, "sortOrder,monthlyPriceNgn", map[string]bool{
			"sortOrder,monthlyPriceNgn": true,
			"monthlyPriceNgn":           true,
			"-monthlyPriceNgn":          true,
			"name":                      true,
			"-created":                  true,
		})
		q := e.Request.URL.Query()
		var filters []string
		params := dbx.Params{}
		if st := strings.TrimSpace(q.Get("isActive")); st == "1" {
			filters = append(filters, "isActive = true")
		} else if st == "0" {
			filters = append(filters, "isActive = false")
		}
		if pp.Q != "" {
			filters = append(filters, "(name ~ {:q} || slug ~ {:q} || description ~ {:q})")
			params["q"] = pp.Q
		}
		filter := joinAnd(filters)

		total := countRecords(app, "plans", filter, params)
		records, err := app.FindRecordsByFilter("plans", filter, pp.Sort, pp.PerPage, pp.Offset, params)
		if err != nil {
			return e.InternalServerError("Failed to load plans.", err)
		}

		// Compute subscriber counts in one pass
		users, _ := app.FindAllRecords("users")
		subCounts := map[string]int{}
		for _, u := range users {
			slug := u.GetString("plan")
			if slug == "" {
				slug = "free"
			}
			subCounts[slug]++
		}

		out := make([]map[string]any, 0, len(records))
		for _, r := range records {
			out = append(out, planRecordJSON(r, subCounts[r.GetString("slug")]))
		}
		return e.JSON(http.StatusOK, paginatedResponse(out, pp, total))
	})

	// Create a new subscription plan
	group.POST("/plans", func(e *core.RequestEvent) error {
		var payload adminPlanPayload
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		slug, err := validatePlanPayload(payload, true)
		if err != nil {
			return e.BadRequestError(err.Error(), nil)
		}
		if _, findErr := app.FindFirstRecordByFilter("plans", "slug = {:s}", dbx.Params{"s": slug}); findErr == nil {
			return e.BadRequestError(fmt.Sprintf("A plan with slug %q already exists.", slug), nil)
		}

		col, err := app.FindCollectionByNameOrId("plans")
		if err != nil {
			return e.InternalServerError("Plans collection missing.", err)
		}

		isActive := true
		if payload.IsActive != nil {
			isActive = *payload.IsActive
		}
		isDefault := false
		if payload.IsDefault != nil {
			isDefault = *payload.IsDefault
		}
		if isDefault {
			isActive = true
		}
		sortOrder := 50
		if payload.SortOrder != nil {
			sortOrder = *payload.SortOrder
		}

		rec := core.NewRecord(col)
		rec.Set("slug", slug)
		rec.Set("name", strings.TrimSpace(payload.Name))
		rec.Set("description", strings.TrimSpace(payload.Description))
		rec.Set("activeLimit", payload.ActiveLimit)
		rec.Set("maxImages", payload.MaxImages)
		rec.Set("expiryDays", payload.ExpiryDays)
		rec.Set("monthlyCredits", payload.MonthlyCredits)
		rec.Set("teamSeats", payload.TeamSeats)
		rec.Set("requiredTier", payload.RequiredTier)
		rec.Set("monthlyPriceNgn", payload.MonthlyPriceNGN)
		rec.Set("features", cleanFeatures(payload.Features))
		rec.Set("isActive", isActive)
		rec.Set("isDefault", isDefault)
		rec.Set("sortOrder", sortOrder)

		if err := app.Save(rec); err != nil {
			return e.InternalServerError("Failed to create plan.", err)
		}
		if isDefault {
			clearOtherDefaults(app, rec.Id)
		}

		after := planRecordJSON(rec, 0)
		logAdminAction(app, e, auditEntry{
			Action:     "plan.created",
			TargetType: "plan",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("Created plan %q (%s)", rec.GetString("name"), slug),
			After:      after,
		})
		return e.JSON(http.StatusCreated, after)
	})

	// Update an existing plan
	group.POST("/plans/{id}/update", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		var payload adminPlanPayload
		if err := e.BindBody(&payload); err != nil {
			return e.BadRequestError("Invalid request body.", err)
		}
		if _, err := validatePlanPayload(payload, false); err != nil {
			return e.BadRequestError(err.Error(), nil)
		}

		rec, err := app.FindRecordById("plans", id)
		if err != nil {
			return e.NotFoundError("Plan not found.", nil)
		}
		before := planRecordJSON(rec, 0)

		isActive := rec.GetBool("isActive")
		if payload.IsActive != nil {
			isActive = *payload.IsActive
		}
		isDefault := rec.GetBool("isDefault")
		if payload.IsDefault != nil {
			isDefault = *payload.IsDefault
		}
		if rec.GetBool("isDefault") && !isDefault {
			return e.BadRequestError("Set another plan as default before removing default status from this plan.", nil)
		}
		if isDefault && !isActive {
			return e.BadRequestError("The default plan cannot be deactivated.", nil)
		}

		rec.Set("name", strings.TrimSpace(payload.Name))
		rec.Set("description", strings.TrimSpace(payload.Description))
		rec.Set("activeLimit", payload.ActiveLimit)
		rec.Set("maxImages", payload.MaxImages)
		rec.Set("expiryDays", payload.ExpiryDays)
		rec.Set("monthlyCredits", payload.MonthlyCredits)
		rec.Set("teamSeats", payload.TeamSeats)
		rec.Set("requiredTier", payload.RequiredTier)
		rec.Set("monthlyPriceNgn", payload.MonthlyPriceNGN)
		rec.Set("features", cleanFeatures(payload.Features))
		rec.Set("isActive", isActive)
		rec.Set("isDefault", isDefault)
		if payload.SortOrder != nil {
			rec.Set("sortOrder", *payload.SortOrder)
		}

		if err := app.Save(rec); err != nil {
			return e.InternalServerError("Failed to update plan.", err)
		}
		if isDefault {
			clearOtherDefaults(app, rec.Id)
		}

		subs := countRecords(app, "users", "plan = {:s}", dbx.Params{"s": rec.GetString("slug")})
		after := planRecordJSON(rec, subs)
		logAdminAction(app, e, auditEntry{
			Action:     "plan.updated",
			TargetType: "plan",
			TargetID:   rec.Id,
			Summary:    fmt.Sprintf("Updated plan %q (%s)", rec.GetString("name"), rec.GetString("slug")),
			Before:     before,
			After:      after,
		})
		return e.JSON(http.StatusOK, after)
	})

	// Delete a plan (only if not default and has zero subscribers)
	group.DELETE("/plans/{id}", func(e *core.RequestEvent) error {
		id := e.Request.PathValue("id")
		rec, err := app.FindRecordById("plans", id)
		if err != nil {
			return e.NotFoundError("Plan not found.", nil)
		}
		if rec.GetBool("isDefault") {
			return e.BadRequestError("Cannot delete the default plan.", nil)
		}
		slug := rec.GetString("slug")
		subs := countRecords(app, "users", "plan = {:s}", dbx.Params{"s": slug})
		if subs > 0 {
			return e.JSON(http.StatusConflict, map[string]any{
				"message": fmt.Sprintf("Cannot delete %q because %d user(s) are on this plan. Deactivate it instead.", rec.GetString("name"), subs),
			})
		}
		before := planRecordJSON(rec, 0)
		if err := app.Delete(rec); err != nil {
			return e.InternalServerError("Failed to delete plan.", err)
		}
		logAdminAction(app, e, auditEntry{
			Action:     "plan.deleted",
			TargetType: "plan",
			TargetID:   id,
			Summary:    fmt.Sprintf("Deleted plan %q (%s)", before["name"], slug),
			Before:     before,
		})
		return e.JSON(http.StatusOK, map[string]any{"deleted": true, "id": id})
	})
}
