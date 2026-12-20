package plans

import (
	"encoding/json"
	"strings"

	"github.com/pocketbase/pocketbase/core"
)

// Spec defines the entitlements and pricing for a seller subscription tier.
type Spec struct {
	ID              string   `json:"id"`
	Name            string   `json:"name"`
	Description     string   `json:"description,omitempty"`
	ActiveLimit     int      `json:"activeLimit"`
	MaxImages       int      `json:"maxImages"`
	ExpiryDays      int      `json:"expiryDays"`
	MonthlyCredits  int      `json:"monthlyCredits"`
	TeamSeats       int      `json:"teamSeats"`
	RequiredTier    int      `json:"requiredTier"`
	MonthlyPriceNGN int      `json:"monthlyPriceNgn"`
	Features        []string `json:"features,omitempty"`
	IsActive        bool     `json:"isActive"`
	IsDefault       bool     `json:"isDefault"`
	SortOrder       int      `json:"sortOrder"`
}

// All holds built-in fallback plan definitions used for initial seeding and
// when the plans collection is unavailable.
var All = map[string]Spec{
	"free": {
		ID:              "free",
		Name:            "Free",
		Description:     "Get started listing codebases and apps with 0% sales commission.",
		ActiveLimit:     2,
		MaxImages:       5,
		ExpiryDays:      60,
		MonthlyCredits:  0,
		TeamSeats:       1,
		RequiredTier:    0,
		MonthlyPriceNGN: 0,
		Features:        []string{},
		IsActive:        true,
		IsDefault:       true,
		SortOrder:       0,
	},
	"pro": {
		ID:              "pro",
		Name:            "Pro",
		Description:     "For active indie developers selling multiple products.",
		ActiveLimit:     15,
		MaxImages:       10,
		ExpiryDays:      90,
		MonthlyCredits:  2,
		TeamSeats:       1,
		RequiredTier:    1,
		MonthlyPriceNGN: 15000,
		Features:        []string{},
		IsActive:        true,
		IsDefault:       false,
		SortOrder:       10,
	},
	"studio": {
		ID:              "studio",
		Name:            "Studio",
		Description:     "For agencies and studios shipping at scale.",
		ActiveLimit:     50,
		MaxImages:       20,
		ExpiryDays:      90,
		MonthlyCredits:  8,
		TeamSeats:       3,
		RequiredTier:    2,
		MonthlyPriceNGN: 45000,
		Features:        []string{},
		IsActive:        true,
		IsDefault:       false,
		SortOrder:       20,
	},
}

// DefaultOrder defines the display order for built-in fallback plans.
var DefaultOrder = []string{"free", "pro", "studio"}

// RecordToSpec converts a PocketBase `plans` record to a Spec.
func RecordToSpec(rec *core.Record) Spec {
	var features []string
	if raw := rec.GetString("features"); raw != "" {
		_ = json.Unmarshal([]byte(raw), &features)
	}
	if features == nil {
		features = []string{}
	}
	return Spec{
		ID:              rec.GetString("slug"),
		Name:            rec.GetString("name"),
		Description:     rec.GetString("description"),
		ActiveLimit:     rec.GetInt("activeLimit"),
		MaxImages:       rec.GetInt("maxImages"),
		ExpiryDays:      rec.GetInt("expiryDays"),
		MonthlyCredits:  rec.GetInt("monthlyCredits"),
		TeamSeats:       rec.GetInt("teamSeats"),
		RequiredTier:    rec.GetInt("requiredTier"),
		MonthlyPriceNGN: rec.GetInt("monthlyPriceNgn"),
		Features:        features,
		IsActive:        rec.GetBool("isActive"),
		IsDefault:       rec.GetBool("isDefault"),
		SortOrder:       rec.GetInt("sortOrder"),
	}
}

// LoadActive returns all active plans from PocketBase ordered by sortOrder and price.
// Falls back to built-in plans if the collection is empty or missing.
func LoadActive(app core.App) []Spec {
	if app != nil {
		recs, err := app.FindRecordsByFilter("plans", "isActive = true", "sortOrder,monthlyPriceNgn,name", 100, 0)
		if err == nil && len(recs) > 0 {
			out := make([]Spec, 0, len(recs))
			for _, r := range recs {
				out = append(out, RecordToSpec(r))
			}
			return out
		}
	}
	out := make([]Spec, 0, len(DefaultOrder))
	for _, id := range DefaultOrder {
		out = append(out, All[id])
	}
	return out
}

// FindBySlug returns a plan spec from PocketBase (falling back to built-in All).
func FindBySlug(app core.App, slug string) (Spec, bool) {
	slug = strings.TrimSpace(slug)
	if slug == "" {
		return Spec{}, false
	}
	if app != nil {
		rec, err := app.FindFirstRecordByFilter("plans", "slug = {:slug}", map[string]any{"slug": slug})
		if err == nil && rec != nil {
			return RecordToSpec(rec), true
		}
	}
	spec, ok := All[slug]
	return spec, ok
}

// GetFromApp returns the plan spec from PocketBase, falling back to the default
// plan or built-in Free plan if unset or unknown.
func GetFromApp(app core.App, slug string) Spec {
	if spec, ok := FindBySlug(app, slug); ok {
		return spec
	}
	if app != nil {
		if rec, err := app.FindFirstRecordByFilter("plans", "isDefault = true", map[string]any{}); err == nil && rec != nil {
			return RecordToSpec(rec)
		}
	}
	return All["free"]
}

// Get returns the built-in plan spec, defaulting to Free if unset or unknown.
func Get(plan string) Spec {
	if spec, ok := All[plan]; ok {
		return spec
	}
	return All["free"]
}

// BoostPriceNGN returns the standalone boost price for a given duration.
func BoostPriceNGN(days int) int {
	switch days {
	case 7:
		return 5000
	case 14:
		return 9000
	case 30:
		return 16000
	default:
		return 0
	}
}

// VerificationFeeNGN returns the annual application/renewal fee for a tier.
func VerificationFeeNGN(tier int) int {
	switch tier {
	case 1:
		return 7500
	case 2:
		return 25000
	default:
		return 0
	}
}
