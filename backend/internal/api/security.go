package api

import (
	"github.com/pocketbase/pocketbase/core"
)

func isAdminRequest(e *core.RecordRequestEvent) bool {
	if e.HasSuperuserAuth() {
		return true
	}
	return e.Auth != nil && e.Auth.GetString("role") == "admin"
}

var privilegedUserFields = []string{
	"role",
	"plan",
	"planStatus",
	"planPeriodEnd",
	"boostCredits",
	"verificationTier",
	"verificationExpiresAt",
	"suspended",
	"suspendedReason",
}

var privilegedListingFields = []string{
	"badges",
	"badgesVerifiedAt",
	"badgeVersion",
	"featured",
	"isBoosted",
	"boostExpiresAt",
	"sponsoredLabel",
	"paymentLinkDisabled",
	"paymentLinkDisabledReason",
	"views",
	"uniqueViews",
	"outboundClicks",
	"flaggedReason",
	"autoCheckNotes",
}

// RegisterSecurityHooks prevents non-admin clients from mutating privileged
// user entitlements or listing trust/analytics fields directly via PocketBase's
// REST API. Server-side Go handlers calling app.Save / app.SaveNoValidate
// bypass *Request hooks and continue working normally.
func RegisterSecurityHooks(app core.App) {
	app.OnRecordCreateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		if !isAdminRequest(e) {
			e.Record.Set("role", "user")
			e.Record.Set("plan", "free")
			e.Record.Set("planStatus", "active")
			e.Record.Set("planPeriodEnd", "")
			e.Record.Set("boostCredits", 0)
			e.Record.Set("verificationTier", 0)
			e.Record.Set("verificationExpiresAt", "")
			e.Record.Set("suspended", false)
			e.Record.Set("suspendedReason", "")
		}
		return e.Next()
	})

	app.OnRecordUpdateRequest("users").BindFunc(func(e *core.RecordRequestEvent) error {
		if !isAdminRequest(e) {
			orig := e.Record.Original()
			for _, field := range privilegedUserFields {
				e.Record.Set(field, orig.Get(field))
			}
		}
		return e.Next()
	})

	app.OnRecordCreateRequest("listings").BindFunc(func(e *core.RecordRequestEvent) error {
		if !isAdminRequest(e) {
			e.Record.Set("badges", []string{})
			e.Record.Set("badgesVerifiedAt", "")
			e.Record.Set("badgeVersion", 0)
			e.Record.Set("featured", false)
			e.Record.Set("isBoosted", false)
			e.Record.Set("boostExpiresAt", "")
			e.Record.Set("sponsoredLabel", "")
			e.Record.Set("paymentLinkDisabled", false)
			e.Record.Set("paymentLinkDisabledReason", "")
			e.Record.Set("views", 0)
			e.Record.Set("uniqueViews", 0)
			e.Record.Set("outboundClicks", 0)
			e.Record.Set("flaggedReason", "")
			e.Record.Set("autoCheckNotes", "")
		}
		return e.Next()
	})

	app.OnRecordUpdateRequest("listings").BindFunc(func(e *core.RecordRequestEvent) error {
		if !isAdminRequest(e) {
			orig := e.Record.Original()
			for _, field := range privilegedListingFields {
				e.Record.Set(field, orig.Get(field))
			}
		}
		return e.Next()
	})
}
