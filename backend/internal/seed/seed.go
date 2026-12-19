package seed

import (
	"time"

	"github.com/pocketbase/pocketbase/core"
)

// Run populates realistic dummy data idempotently when the marketplace is empty.
// Safe to call on every server start in development.
func Run(app core.App) error {
	usersCol, err := app.FindCollectionByNameOrId("users")
	if err != nil {
		return err
	}
	listingsCol, err := app.FindCollectionByNameOrId("listings")
	if err != nil {
		return err
	}

	// Ensure existing dev account has admin access & sensible defaults for testing.
	if devUser, err := app.FindAuthRecordByEmail("users", "desto4q+user1@gmail.com"); err == nil {
		changed := false
		if devUser.GetString("role") != "admin" {
			devUser.Set("role", "admin")
			changed = true
		}
		if devUser.GetString("name") == "" {
			devUser.Set("name", "Destiny Okoye")
			devUser.Set("headline", "Full-stack developer · React, TanStack & Go")
			devUser.Set("bio", "Building developer tools, SaaS boilerplates, and practical web apps out of Lagos.")
			devUser.Set("skills", []string{"React", "TypeScript", "TanStack Start", "Go", "PocketBase"})
			devUser.Set("links", map[string]string{"github": "https://github.com/destiny", "website": "https://devplaza.example", "x": "", "linkedin": ""})
			devUser.Set("location", "Lagos, Nigeria")
			devUser.Set("timezone", "Africa/Lagos")
			devUser.Set("responseTime", "Within 1 hour")
			devUser.Set("openToCollaborate", true)
			changed = true
		}
		if devUser.GetString("plan") == "" {
			devUser.Set("plan", "pro")
			devUser.Set("planStatus", "active")
			devUser.Set("planPeriodEnd", time.Now().AddDate(0, 1, 0))
			devUser.Set("boostCredits", 2)
			changed = true
		}
		if devUser.GetInt("verificationTier") < 1 {
			devUser.Set("verificationTier", 1)
			devUser.Set("verificationExpiresAt", time.Now().AddDate(1, 0, 0))
			changed = true
		}
		if changed {
			_ = app.Save(devUser)
		}
	}

	// Skip bulk seeding if listings already exist.
	existingListings, err := app.FindRecordsByFilter("listings", "", "", 1, 0)
	if err == nil && len(existingListings) > 0 {
		return nil
	}

	ensureUser := func(email, name, headline, bio, location, timezone, responseTime, plan string, tier int, open bool, skills []string, links map[string]string) (*core.Record, error) {
		if existing, err := app.FindAuthRecordByEmail("users", email); err == nil {
			return existing, nil
		}
		u := core.NewRecord(usersCol)
		u.SetEmail(email)
		u.SetPassword("devplaza123")
		u.SetVerified(true)
		u.Set("phone", "+2348090001122")
		u.Set("phoneVerified", true)
		u.Set("name", name)
		u.Set("headline", headline)
		u.Set("bio", bio)
		u.Set("location", location)
		u.Set("timezone", timezone)
		u.Set("responseTime", responseTime)
		u.Set("openToCollaborate", open)
		u.Set("skills", skills)
		u.Set("links", links)
		u.Set("role", "user")
		u.Set("plan", plan)
		u.Set("planStatus", "active")
		u.Set("planPeriodEnd", time.Now().AddDate(0, 1, 0))
		u.Set("verificationTier", tier)
		if tier >= 1 {
			u.Set("verificationExpiresAt", time.Now().AddDate(1, 0, 0))
		}
		if plan == "pro" {
			u.Set("boostCredits", 2)
		} else if plan == "studio" {
			u.Set("boostCredits", 8)
		}
		if err := app.Save(u); err != nil {
			return nil, err
		}
		return u, nil
	}

	ada, err := ensureUser(
		"ada@lagoslabs.example",
		"Adaeze Nnadi",
		"SaaS builder & UI engineer",
		"I ship production Next.js & TanStack boilerplates with Paystack billing, RBAC, and clean docs.",
		"Lagos, Nigeria",
		"Africa/Lagos",
		"Within 1 hour",
		"studio",
		2,
		true,
		[]string{"TypeScript", "React", "Next.js", "PostgreSQL", "Tailwind CSS"},
		map[string]string{"github": "https://github.com/adaeze", "website": "https://lagoslabs.example", "x": "https://x.com/adaeze", "linkedin": ""},
	)
	if err != nil {
		return err
	}

	kemi, err := ensureUser(
		"kemi@builder.example",
		"Kemi Adeyemi",
		"Mobile & fintech developer",
		"Flutter & Go engineer selling battle-tested merchant apps and starter kits for African startups.",
		"Abuja, Nigeria",
		"Africa/Lagos",
		"Same day",
		"pro",
		1,
		true,
		[]string{"Flutter", "Dart", "Go", "PocketBase", "Paystack"},
		map[string]string{"github": "https://github.com/kemi", "website": "https://kemibuilds.example", "x": "", "linkedin": "https://linkedin.com/in/kemi"},
	)
	if err != nil {
		return err
	}

	tunde, err := ensureUser(
		"tunde@indie.example",
		"Tunde Balogun",
		"Indie hacker",
		"Side projects, automation scripts, and lightweight web apps built on weekends.",
		"London, UK",
		"Europe/London",
		"Within 24 hours",
		"free",
		0,
		false,
		[]string{"Python", "FastAPI", "React", "SQLite"},
		map[string]string{"github": "https://github.com/tunde", "website": "", "x": "", "linkedin": ""},
	)
	if err != nil {
		return err
	}

	now := time.Now()
	seedListings := []map[string]any{
		{
			"seller":               ada.Id,
			"title":                "NairaSaaS — Full-Stack SaaS Boilerplate (React + Go)",
			"summary":              "Auth, Paystack billing, team seats, admin console, and email templates ready to launch.",
			"description":          "Launch your next SaaS in a weekend instead of a month.\n\nNairaSaaS includes email & phone OTP auth, Paystack subscription webhooks, multi-tenant workspaces, role-based permissions, transactional email templates, and a complete admin dashboard.\n\nBuilt with TanStack Start, Tailwind CSS v4, shadcn/ui, and PocketBase Go.",
			"type":                 "codebase",
			"category":             "saas-boilerplate",
			"tags":                 []string{"saas", "paystack", "auth", "multi-tenant", "admin"},
			"stack":                []string{"React", "TypeScript", "TanStack Start", "Go", "PocketBase"},
			"price":                95000,
			"currency":             "NGN",
			"saleModel":            "multi-buyer-licence",
			"demoUrl":              "https://demo.nairasaas.example",
			"repoUrl":              "https://github.com/adaeze/nairasaas-preview",
			"setupNotes":           "Requires Bun 1.2+ and Go 1.23+. Includes docker-compose and step-by-step README.",
			"ownershipDeclaration": true,
			"licenceTerms":         "Commercial licence for unlimited personal or client projects. No reselling as a boilerplate.",
			"includedAssets":       "Full frontend + backend source code, Figma design tokens, Paystack webhook docs, 30 days email support.",
			"handoverMethod":       "Instant private GitHub repository invite after checkout.",
			"supportTerms":         "30 days of setup and bug-fix support via email.",
			"refundPolicy":         "14-day refund if code does not build following README instructions.",
			"paymentLink":          "https://paystack.com/pay/nairasaas-dev-plaza",
			"status":               "active",
			"badges":               []string{"ownership", "build", "demo"},
			"badgesVerifiedAt":     now.AddDate(0, -1, 0),
			"featured":             true,
			"sponsoredLabel":       "featured",
			"views":                428,
			"uniqueViews":          312,
			"outboundClicks":       47,
			"expiresAt":            now.AddDate(0, 0, 85),
		},
		{
			"seller":               kemi.Id,
			"title":                "QuickPOS — Offline-First Merchant Web & Mobile App",
			"summary":              "Inventory, receipts, WhatsApp invoicing, and daily sales reports for retail shops.",
			"description":          "QuickPOS is a live, profitable micro-SaaS serving small retail stores in Abuja and Lagos.\n\nIncludes Flutter mobile app, web admin portal, Go API backend, barcode scanner support, offline sync queue, and automated thermal receipt printing.",
			"type":                 "app",
			"category":             "complete-app",
			"tags":                 []string{"pos", "retail", "offline-first", "fintech", "micro-saas"},
			"stack":                []string{"Flutter", "Go", "PostgreSQL", "React"},
			"price":                2400000,
			"currency":             "NGN",
			"saleModel":            "exclusive",
			"demoUrl":              "https://quickpos-demo.example",
			"repoUrl":              "https://github.com/kemi/quickpos-overview",
			"setupNotes":           "Runs on a single $12/mo VPS. Automated deploy scripts included.",
			"ownershipDeclaration": true,
			"licenceTerms":         "Exclusive full IP transfer including domain, app store listings, and customer data.",
			"includedAssets":       "Source code, quickpos.example domain, Play Store listing, 14 paying merchant accounts, branding kit.",
			"handoverMethod":       "GitHub repo transfer, domain push, and 2-hour live handover call.",
			"supportTerms":         "60 days transition support included.",
			"refundPolicy":         "Final sale after handover.",
			"monthlyRevenue":       320000,
			"monthlyCosts":         48000,
			"monthlyTraffic":       4800,
			"reasonForSelling":     "Focusing full-time on a new B2B payments startup.",
			"paymentLink":          "https://flutterwave.com/pay/quickpos-transfer",
			"status":               "active",
			"badges":               []string{"ownership", "demo"},
			"badgesVerifiedAt":     now.AddDate(0, 0, -14),
			"isBoosted":            true,
			"boostExpiresAt":       now.AddDate(0, 0, 21),
			"sponsoredLabel":       "sponsored",
			"views":                615,
			"uniqueViews":          441,
			"outboundClicks":       29,
			"expiresAt":            now.AddDate(0, 0, 72),
		},
		{
			"seller":               ada.Id,
			"title":                "PlazaKit — Marketplace UI Components (Tailwind v4)",
			"summary":              "42 accessible marketplace components: listing cards, filter drawers, pricing tables, and chat.",
			"description":          "Designed specifically for classifieds, directories, and SaaS marketplaces.\n\nIncludes dark/light themes, keyboard-accessible filter popovers, seller trust cards, verified badge pills, responsive gallery sliders, and dashboard analytics tables.",
			"type":                 "codebase",
			"category":             "ui-kit",
			"tags":                 []string{"ui", "components", "tailwind", "marketplace", "shadcn"},
			"stack":                []string{"React", "Tailwind CSS", "TypeScript", "shadcn/ui"},
			"price":                35000,
			"currency":             "NGN",
			"saleModel":            "multi-buyer-licence",
			"demoUrl":              "https://plazakit.example",
			"setupNotes":           "Copy-paste into any Vite or Next.js project with Tailwind CSS v4.",
			"ownershipDeclaration": true,
			"licenceTerms":         "Use in unlimited projects. Redistribution as a competing UI kit is prohibited.",
			"includedAssets":       "42 React components, Storybook previews, Figma file.",
			"handoverMethod":       "Private repo + downloadable zip.",
			"supportTerms":         "Email support for 30 days.",
			"refundPolicy":         "7-day refund on technical defects.",
			"paymentLink":          "https://lemonsqueezy.com/checkout/plazakit",
			"status":               "active",
			"badges":               []string{"build", "demo"},
			"badgesVerifiedAt":     now.AddDate(0, 0, -9),
			"views":                289,
			"uniqueViews":          220,
			"outboundClicks":       31,
			"expiresAt":            now.AddDate(0, 0, 80),
		},
		{
			"seller":               kemi.Id,
			"title":                "PayLink Starter — Checkout & Webhook Service (Go)",
			"summary":              "Lightweight Go microservice for generating payment links and verifying Paystack/Flutterwave webhooks.",
			"description":          "Drop-in payment link generator with idempotent webhook handling, receipt emails, and retry queues.",
			"type":                 "codebase",
			"category":             "starter-kit",
			"tags":                 []string{"payments", "webhooks", "go", "api"},
			"stack":                []string{"Go", "SQLite", "Docker"},
			"price":                45000,
			"currency":             "NGN",
			"saleModel":            "multi-buyer-licence",
			"repoUrl":              "https://github.com/kemi/paylink-docs",
			"ownershipDeclaration": true,
			"licenceTerms":         "Single team commercial licence.",
			"includedAssets":       "Go source code, Dockerfile, Postman collection, unit tests.",
			"handoverMethod":       "GitHub invite.",
			"paymentLink":          "https://paystack.com/pay/paylink-go",
			"status":               "active",
			"badges":               []string{"ownership"},
			"views":                174,
			"uniqueViews":          130,
			"outboundClicks":       18,
			"expiresAt":            now.AddDate(0, 0, 65),
		},
		{
			"seller":               tunde.Id,
			"title":                "InvoiceBot — Automated PDF Invoice Generator",
			"summary":              "FastAPI + React tool that converts JSON or CSV entries into branded PDF invoices.",
			"description":          "Clean, minimal invoicing utility with multi-currency formatting, tax calculations, and email sending.",
			"type":                 "app",
			"category":             "complete-app",
			"tags":                 []string{"invoicing", "pdf", "automation", "freelance"},
			"stack":                []string{"Python", "FastAPI", "React", "SQLite"},
			"price":                0,
			"currency":             "NGN",
			"contactForPrice":      true,
			"saleModel":            "contact",
			"demoUrl":              "https://invoicebot.example",
			"ownershipDeclaration": true,
			"licenceTerms":         "Flexible — open to either multi-buyer licence or full acquisition.",
			"includedAssets":       "Full repo, PDF templates, deployment guide.",
			"handoverMethod":       "Direct repo transfer after call.",
			"contactForPayment":    true,
			"contactLink":          "https://cal.com/tunde",
			"status":               "active",
			"views":                142,
			"uniqueViews":          109,
			"outboundClicks":       0,
			"expiresAt":            now.AddDate(0, 0, 48),
		},
		{
			"seller":               ada.Id,
			"title":                "SchoolSync — Multi-Campus School Portal (Exclusive Sale)",
			"summary":              "Attendance, grading, parent SMS alerts, and fee tracking built for private schools.",
			"description":          "Complete web app ready for exclusive acquisition and white-labelling. Awaiting Ownership Check review before going live.",
			"type":                 "app",
			"category":             "complete-app",
			"tags":                 []string{"edtech", "portal", "school", "saas"},
			"stack":                []string{"React", "Node.js", "PostgreSQL"},
			"price":                1800000,
			"currency":             "NGN",
			"saleModel":            "exclusive",
			"demoUrl":              "https://schoolsync.example",
			"ownershipDeclaration": true,
			"flaggedReason":        "Exclusive sales require Ownership Check before going live",
			"monthlyRevenue":       190000,
			"monthlyCosts":         32000,
			"monthlyTraffic":       2200,
			"reasonForSelling":     "Moving to boilerplate products.",
			"status":               "in_review",
			"views":                18,
			"uniqueViews":          12,
			"expiresAt":            now.AddDate(0, 0, 90),
		},
	}

	var firstListing *core.Record
	var exclusiveListing *core.Record
	for _, data := range seedListings {
		rec := core.NewRecord(listingsCol)
		for k, v := range data {
			rec.Set(k, v)
		}
		if err := app.SaveNoValidate(rec); err != nil {
			return err
		}
		if firstListing == nil {
			firstListing = rec
		}
		if rec.GetString("status") == "in_review" {
			exclusiveListing = rec
		}
	}

	// Sample messaging thread + messages for the dev user if present
	if devUser, err := app.FindAuthRecordByEmail("users", "desto4q+user1@gmail.com"); err == nil && firstListing != nil {
		if threadsCol, err := app.FindCollectionByNameOrId("threads"); err == nil {
			t := core.NewRecord(threadsCol)
			t.Set("listing", firstListing.Id)
			t.Set("participants", []string{devUser.Id, ada.Id})
			t.Set("subject", firstListing.GetString("title"))
			t.Set("lastMessageAt", now.Add(-15*time.Minute))
			t.Set("lastMessagePreview", "Happy to walk you through the Paystack webhook setup!")
			if err := app.Save(t); err == nil {
				if msgsCol, err := app.FindCollectionByNameOrId("messages"); err == nil {
					m1 := core.NewRecord(msgsCol)
					m1.Set("thread", t.Id)
					m1.Set("sender", devUser.Id)
					m1.Set("body", "Hi Adaeze, does NairaSaaS include team seat invitations out of the box?")
					m1.Set("readBy", []string{devUser.Id, ada.Id})
					_ = app.Save(m1)

					m2 := core.NewRecord(msgsCol)
					m2.Set("thread", t.Id)
					m2.Set("sender", ada.Id)
					m2.Set("body", "Yes! Team invites, roles, and billing are wired up. Happy to walk you through the Paystack webhook setup!")
					m2.Set("readBy", []string{ada.Id})
					_ = app.Save(m2)
				}
			}
		}

		if notifsCol, err := app.FindCollectionByNameOrId("notifications"); err == nil {
			n := core.NewRecord(notifsCol)
			n.Set("user", devUser.Id)
			n.Set("type", "message")
			n.Set("title", "New message from Adaeze Nnadi")
			n.Set("body", "Happy to walk you through the Paystack webhook setup!")
			n.Set("link", "/dashboard/messages")
			n.Set("read", false)
			_ = app.Save(n)

			n2 := core.NewRecord(notifsCol)
			n2.Set("user", devUser.Id)
			n2.Set("type", "verification")
			n2.Set("title", "Verified Developer active")
			n2.Set("body", "Your Tier 1 badge is live and Pro plan entitlements are unlocked.")
			n2.Set("link", "/dashboard/verification")
			n2.Set("read", true)
			_ = app.Save(n2)
		}
	}

	// Sample pending verification application for admin queue
	if verifCol, err := app.FindCollectionByNameOrId("verification_applications"); err == nil {
		va := core.NewRecord(verifCol)
		va.Set("user", tunde.Id)
		va.Set("tier", 1)
		va.Set("status", "pending")
		va.Set("workLink", "https://github.com/tunde")
		va.Set("documentNote", "National ID & selfie submitted (dev placeholder)")
		va.Set("notes", "Planning to upgrade to Pro and boost InvoiceBot.")
		va.Set("feePaid", true)
		_ = app.Save(va)
	}

	// Sample pending badge application for admin queue
	if badgeCol, err := app.FindCollectionByNameOrId("badge_applications"); err == nil && exclusiveListing != nil {
		ba := core.NewRecord(badgeCol)
		ba.Set("listing", exclusiveListing.Id)
		ba.Set("applicant", ada.Id)
		ba.Set("badge", "ownership")
		ba.Set("status", "pending")
		ba.Set("evidenceUrl", "https://github.com/adaeze/schoolsync-verify")
		ba.Set("notes", "DNS TXT record added on schoolsync.example and repo collaborator invite sent.")
		_ = app.Save(ba)
	}

	// Sample open report for admin queue
	if repCol, err := app.FindCollectionByNameOrId("reports"); err == nil && firstListing != nil {
		r := core.NewRecord(repCol)
		r.Set("reporter", tunde.Id)
		r.Set("targetType", "listing")
		r.Set("targetId", firstListing.Id)
		r.Set("reason", "other")
		r.Set("details", "Just a sample moderation report seeded so the admin queue can be tested.")
		r.Set("status", "open")
		r.Set("severity", "normal")
		_ = app.Save(r)
	}

	// Sample billing events so admin revenue metrics aren't zero
	if billCol, err := app.FindCollectionByNameOrId("billing_events"); err == nil {
		events := []struct {
			user   string
			kind   string
			plan   string
			amount int
			note   string
		}{
			{ada.Id, "subscription", "studio", 45000, "Studio monthly subscription"},
			{kemi.Id, "subscription", "pro", 15000, "Pro monthly subscription"},
			{kemi.Id, "boost", "", 16000, "30-day boost for QuickPOS"},
			{ada.Id, "verification", "tier-2", 25000, "Verified Business annual review"},
		}
		for i, ev := range events {
			rec := core.NewRecord(billCol)
			rec.Set("user", ev.user)
			rec.Set("kind", ev.kind)
			rec.Set("plan", ev.plan)
			rec.Set("amount", ev.amount)
			rec.Set("currency", "NGN")
			rec.Set("status", "paid")
			rec.Set("reference", "DP-SEED-"+string(rune('A'+i)))
			rec.Set("note", ev.note)
			_ = app.Save(rec)
		}
	}

	return nil
}
