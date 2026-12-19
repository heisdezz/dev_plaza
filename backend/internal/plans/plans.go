package plans

// Spec defines the entitlements and pricing for a seller subscription tier.
type Spec struct {
	ID              string `json:"id"`
	Name            string `json:"name"`
	ActiveLimit     int    `json:"activeLimit"`
	MaxImages       int    `json:"maxImages"`
	ExpiryDays      int    `json:"expiryDays"`
	MonthlyCredits  int    `json:"monthlyCredits"`
	TeamSeats       int    `json:"teamSeats"`
	RequiredTier    int    `json:"requiredTier"`
	MonthlyPriceNGN int    `json:"monthlyPriceNgn"`
}

var All = map[string]Spec{
	"free": {
		ID:              "free",
		Name:            "Free",
		ActiveLimit:     2,
		MaxImages:       5,
		ExpiryDays:      60,
		MonthlyCredits:  0,
		TeamSeats:       1,
		RequiredTier:    0,
		MonthlyPriceNGN: 0,
	},
	"pro": {
		ID:              "pro",
		Name:            "Pro",
		ActiveLimit:     15,
		MaxImages:       10,
		ExpiryDays:      90,
		MonthlyCredits:  2,
		TeamSeats:       1,
		RequiredTier:    1,
		MonthlyPriceNGN: 15000,
	},
	"studio": {
		ID:              "studio",
		Name:            "Studio",
		ActiveLimit:     50,
		MaxImages:       20,
		ExpiryDays:      90,
		MonthlyCredits:  8,
		TeamSeats:       3,
		RequiredTier:    2,
		MonthlyPriceNGN: 45000,
	},
}

// Get returns the plan spec, defaulting to Free if unset or unknown.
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
