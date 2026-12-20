# Implementation Status

**Last updated:** 2026-12-20  
**Product spec:** [`../../PRODUCT.md`](../../PRODUCT.md)  
**Feature docs:** [`../features/README.md`](../features/README.md)

## Currently in progress

- **Admin Dashboard upgrade & security hardening** — documentation complete ([admin-dashboard.md](./admin-dashboard.md)); implementation not started yet (replaces single-tab `/admin` MVP console with nested `/admin/*` sidebar shell, TanStack Table queues, audit logs, billing/links/analytics views, and privileged-field protection hooks).

---

## Done

| Area | Item | Completed | Feature doc |
| :--- | :--- | :--- | :--- |
| Foundation | App scaffold & shared config (TanStack Start frontend, PocketBase Go backend, `app.config.json`, `GET /api/app-info`, starter health-check page) | 2026-12-19 | [app-scaffold.md](../features/app-scaffold.md) |
| Frontend | UI stack & libraries (shadcn/ui + ReUI, TanStack Query, axios, zustand, react-hook-form + zod, sonner, TanStack Table, date-fns, use-debounce, `tsgo` typecheck) and engineering rules in `AGENTS.md` | 2026-12-19 | [ui-stack.md](../features/ui-stack.md) |
| Accounts & Profiles | Email and phone sign-up / authentication (PocketBase auth collections & flows) | 2026-12-19 | [auth.md](../features/auth.md) |
| Accounts & Profiles | Email and phone OTP verification (Tier 0 — Basic; dev-mode `devCode`) | 2026-12-19 | [auth.md](../features/auth.md) |
| Accounts & Profiles | Developer profile (bio, skills, links, location, timezone, response time, open-to-collaborate) | 2026-12-19 | [developer-profile.md](../features/developer-profile.md) |
| Accounts & Profiles | Public developer / seller profile page (`/developers/$id`, privacy-safe view, reputation summary, active listings) | 2026-12-19 | [public-profile.md](../features/public-profile.md) |
| Listings | Listings schema, automated checks, lifecycle enforcement, renewal/expiry, and seller dashboard CRUD | 2026-12-19 | [listing-management.md](../features/listing-management.md) |
| Discovery & Search | Marketplace home, `/listings` search/filters/sort, capped sponsored slots, `/listings/$id` detail, view/outbound tracking, and safety interstitial | 2026-12-19 | [discovery-and-search.md](../features/discovery-and-search.md) |
| Connections & Messaging | In-app threads & messages (text & links, rate limiting, block/report) + notification center | 2026-12-19 | [messaging-and-notifications.md](../features/messaging-and-notifications.md) |
| Verification & Trust | Tier 0/1/2 verification, listing check badges (Ownership/Build/Demo), reputation signals, and reporting/takedown | 2026-12-19 | [verification-and-trust.md](../features/verification-and-trust.md) |
| Monetization & Billing | Free/Pro/Studio plans, tier gating, boosts (7/14/30 days), cancellation, 7-day grace period, and billing history | 2026-12-19 | [monetization-and-billing.md](../features/monetization-and-billing.md) |
| Admin & Policies | Admin console (`/admin` queues, moderation, entitlement overrides, analytics), 6 policy pages, and idempotent dev seed data | 2026-12-19 | [admin-and-policies.md](../features/admin-and-policies.md) |
| Documentation | Base project docs (`getting-started.md`, `architecture.md`, `configuration.md`), `PRODUCT.md`, feature docs folder, and implementation tracker | 2026-12-19 | — |

---

## MVP (Phase 1) Checklist

All items reflect MVP scope from [`PRODUCT.md`](../../PRODUCT.md) §6.1, §7–§11.

### Accounts & Profiles
- [x] Email and phone sign-up / authentication (PocketBase auth collections & flows)
- [x] Email and phone OTP verification (Tier 0 — Basic, dev-mode `devCode`)
- [x] Developer profile (bio, skills, links, location, timezone, response time)
- [x] "Open to collaborate/work" profile flag
- [x] Public developer / seller profile page
- [x] Single account supporting both buyer and seller modes

### Listings
- [x] PocketBase schema & migrations for listings (`Codebase` and `App` types)
- [x] Listing create, edit, pause, renew, mark sold, and delete flows (seller dashboard)
- [x] Listing fields: basics, pricing (`contact for price` or fixed), sale model (exclusive vs multi-buyer licence), technical metadata, rights & handover declaration, optional live-app metrics, external checkout/payment link
- [x] Media uploads (images up to 5 per listing; video URL field ready)
- [x] Listing lifecycle enforcement (`Draft → In review → Active → Paused / Sold / Expired / Removed`)
- [x] Automated submission checks (prohibited keywords, duplicate title check, HTTPS-only payment links, no URL shorteners)
- [x] Manual review requirement for exclusive/full-transfer sales (requires Ownership Check)
- [x] Listing expiration (60 days Free, 90 days Pro/Studio) and free renewal within active cap
- [x] Grace-period / downgrade pausing of excess listings

### Discovery & Search
- [x] Marketplace home & browse experience (`/`, `/listings`)
- [x] Keyword search across title, summary, description, stack, and tags
- [x] Filters: listing type, category, tech stack, price range / "contact for price", verification tier, listing badges, sale model, location/timezone
- [x] Sorting: relevance, newest, price low/high
- [x] Organic ranking signals & capped, clearly labelled **Sponsored** / **Featured** slots
- [x] Listing card & full listing detail page (gallery, stack, included assets, licence/handover terms, seller card, safety reminder)

### Connections, Messaging & Notifications
- [x] In-app messaging threads tied to a listing or developer profile (text & links; no file attachments in MVP)
- [x] Rate limiting for new accounts, thread blocking, and abuse reporting
- [x] **Buy on seller's link** unskippable safety interstitial (destination domain, seller verification tier, off-platform payment warning)
- [x] Outbound tracking redirect (logs listing, buyer, timestamp, destination domain; never stores payment details)
- [x] Disable unsafe/unreachable outbound links & notify seller
- [x] In-app notifications (messages, listing decisions, verification decisions, billing events, boost usage, reports) — email delivery hooks ready once SMTP is configured

### Verification & Trust
- [x] Account verification tiers: Basic (Tier 0), Verified Developer (Tier 1), Verified Business (Tier 2)
- [x] Tier 1/2 application submission flow & protected document field (dev-mode KYC/fee capture)
- [x] Listing badges: Ownership checked, Build checked, Demo checked
- [x] Reputation signals (response time, active listings, verification tier, member since)
- [x] User reporting flow (listing, message, seller, or link) and copyright/takedown notice page

### Monetization & Entitlements
- [x] Plan definitions & entitlement enforcement: Free, Pro, Studio (active listing caps, image limits, verification gating)
- [x] Dev Plaza fee billing endpoints (subscriptions, boosts, verification fees — dev checkout, strictly separate from buyer–seller sales)
- [x] Listing boosts (7, 14, or 30 days, credit or purchase)
- [x] Upgrade, downgrade, cancellation, and 7-day failed-renewal grace period handling

### Seller Dashboard
- [x] Listing management & status overview (sidebar shell)
- [x] Performance metrics (views, unique views, outbound link clicks, message threads)
- [x] Plan usage, remaining active listing slots, and boost credits
- [x] Verification status & application management
- [x] External payment link status & disabled-link health alerts

### Admin Console
- [x] Verification application queue (approve/reject with note)
- [x] Listing review queue (flagged & exclusive sales) and badge issuance
- [x] Reports, takedowns, and account suspension / enforcement ladder
- [x] Featured / sponsored placement management
- [x] Subscription / entitlement overrides
- [x] Disable unsafe outbound payment links
- [x] Core funnel & revenue analytics

### Policies & Legal Pages
- [x] Terms of service (`/terms`)
- [x] Privacy policy (`/privacy`)
- [x] Acceptable use policy (`/policies/acceptable-use`)
- [x] Ownership and licensing rules (`/policies/ownership`)
- [x] Off-platform payment disclaimer (`/policies/payment-disclaimer`)
- [x] Copyright / takedown process page (`/policies/takedown`)

---

## Pending — Later (Phase 2 & 3)

Items from [`PRODUCT.md`](../../PRODUCT.md) §6.3 and §14 (out of MVP scope).

- [ ] Live production integrations: SMS provider (Termii/Twilio), SMTP mailer, KYC provider, Paystack/billing webhook integration for Dev Plaza's own fees
- [ ] Reviews tied to real connections
- [ ] Saved searches and alerts
- [ ] Verified Revenue Check badge for live-app acquisitions
- [ ] Richer build verification
- [ ] Public developer directory
- [ ] Collaboration board
- [ ] Bundles
- [ ] Affiliate / referral program
- [ ] Annual subscription plans & discounts
- [ ] Category sponsorships & promoted developer profiles
- [ ] Expanded team roles & workflows
- [ ] International markets & multi-currency support
- [ ] Native mobile apps (if usage justifies)

---

## MVP release criteria checklist

From [`PRODUCT.md`](../../PRODUCT.md) §12:

- [x] A new seller can register, verify phone, publish a clean Free listing, and appear in search.
- [x] A buyer can search/filter, open the listing, see verification information, message the seller, and go through the external-link interstitial to a seller's checkout.
- [x] A seller can apply for Verified Developer; an admin can approve or reject it; the badge appears on the profile and listings and unlocks Pro purchase.
- [x] A seller can subscribe to Pro and use a boost credit; entitlements and caps are enforced; cancellation and failed renewal behave as specified.
- [x] An exclusive App listing requires Ownership Check before going live.
- [x] An admin can review reports, remove a listing, suspend a seller, and disable an unsafe payment link.
- [x] Dev Plaza stores no buyer–seller payment details and every outbound checkout link shows the payment disclaimer.
- [x] Seller dashboard shows views, messages, and outbound link clicks; Admin analytics shows core funnel and revenue metrics.
