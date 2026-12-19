# Implementation Status

**Last updated:** 2026-12-19  
**Product spec:** [`../../PRODUCT.md`](../../PRODUCT.md)  
**Feature docs:** [`../features/README.md`](../features/README.md)

## Currently in progress

_No features are currently in progress._

---

## Done

| Area | Item | Completed | Feature doc |
| :--- | :--- | :--- | :--- |
| Foundation | App scaffold & shared config (TanStack Start frontend, PocketBase Go backend, `app.config.json`, `GET /api/app-info`, starter health-check page) | 2026-12-19 | [app-scaffold.md](../features/app-scaffold.md) |
| Frontend | UI stack & libraries (shadcn/ui + ReUI, TanStack Query, axios, zustand, react-hook-form + zod, sonner, TanStack Table, date-fns, use-debounce, `tsgo` typecheck) and engineering rules in `AGENTS.md` | 2026-12-19 | [ui-stack.md](../features/ui-stack.md) |
| Accounts & Profiles | Email and phone sign-up / authentication (PocketBase auth collections & flows) | 2026-12-19 | [auth.md](../features/auth.md) |
| Accounts & Profiles | Email and phone OTP verification (Tier 0 — Basic) | 2026-12-19 | [auth.md](../features/auth.md) |
| Accounts & Profiles | Developer profile (bio, skills, links, location, timezone, response time) | 2026-12-19 | [developer-profile.md](../features/developer-profile.md) |
| Accounts & Profiles | "Open to collaborate/work" profile flag | 2026-12-19 | [developer-profile.md](../features/developer-profile.md) |
| Accounts & Profiles | Public developer / seller profile page | 2026-12-19 | [public-profile.md](../features/public-profile.md) |
| Listings | Listings schema & migrations (`listings` collection with seller-owned rules) | 2026-12-19 | [listing-management.md](../features/listing-management.md) |
| Listings | Listing fields (basics, pricing, sale model, technical, rights & handover, live-app metrics, checkout link) | 2026-12-19 | [listing-management.md](../features/listing-management.md) |
| Listings | Seller listing CRUD: create, edit, pause, activate, mark sold, delete + dashboard | 2026-12-19 | [listing-management.md](../features/listing-management.md) |
| Documentation | Base project docs (`getting-started.md`, `architecture.md`, `configuration.md`), `PRODUCT.md`, feature docs folder, and implementation tracker | 2026-12-19 | — |

---

## Pending — MVP (Phase 1)

Items below reflect MVP scope from [`PRODUCT.md`](../../PRODUCT.md) §6.1, §7–§11.

### Accounts & Profiles
- [x] Email and phone sign-up / authentication (PocketBase auth collections & flows)
- [x] Email and phone OTP verification (Tier 0 — Basic)
- [x] Developer profile (bio, skills, links, location, timezone, response time)
- [x] "Open to collaborate/work" profile flag
- [x] Public developer / seller profile page
- [ ] Single account supporting both buyer and seller modes

### Listings
- [x] PocketBase schema & migrations for listings (`Codebase` and `App` types)
- [x] Listing create, edit, pause, mark sold, and delete flows (seller dashboard)
- [x] Listing fields: basics, pricing (`contact for price` or fixed), sale model (exclusive vs multi-buyer licence), technical metadata, rights & handover declaration, optional live-app metrics, external checkout/payment link
- [ ] Listing renewal and expiry handling
- [ ] Media uploads (images & video per plan limit)
- [ ] Listing lifecycle enforcement (`Draft → In review → Active → Paused / Sold / Expired / Removed`)
- [ ] Automated submission checks (prohibited keywords, duplicate detection, HTTPS & link reputation checks, no URL shorteners)
- [ ] Manual review requirement for exclusive/full-transfer sales (requires Ownership Check)
- [ ] Listing expiration (60 days Free, 90 days Pro/Studio) and free renewal within active cap
- [ ] Grace-period pausing of excess listings on downgrade

### Discovery & Search
- [ ] Marketplace home & browse experience
- [ ] Keyword search across title, summary, stack, and tags
- [ ] Filters: listing type, category, tech stack, price range / "contact for price", verification tier, listing badges, sale model, location/timezone
- [ ] Sorting: relevance, newest, price low/high
- [ ] Organic ranking signals & capped, clearly labelled **Sponsored** / **Featured** slots
- [ ] Listing card & full listing detail page (gallery, stack, included assets, licence/handover terms, seller card, safety reminder)

### Connections, Messaging & Notifications
- [ ] In-app messaging threads tied to a listing or developer profile (text & links; no file attachments in MVP)
- [ ] Rate limiting for new accounts, thread blocking, and abuse reporting
- [ ] **Buy on seller's link** unskippable safety interstitial (destination domain, seller verification tier, off-platform payment warning)
- [ ] Outbound tracking redirect (logs listing, buyer, timestamp, destination domain; never stores payment details)
- [ ] Disable unsafe/unreachable outbound links & notify seller
- [ ] Email and in-app notifications (messages, listing decisions, verification decisions, billing events, boost usage, reports)

### Verification & Trust
- [ ] Account verification tiers: Basic (Tier 0), Verified Developer (Tier 1), Verified Business (Tier 2)
- [ ] Tier 1/2 application submission flow, encrypted document storage (restricted to verification team), renewal reminders (30 days before expiry)
- [ ] Listing badges: Ownership checked, Build checked, Demo checked (bound to listing version, 12-month expiry, recheck on core/ownership/handover changes)
- [ ] Reputation signals (response time, response rate, account age, active/sold count, upheld reports)
- [ ] User reporting flow (listing, message, seller, or link) and copyright/takedown + counter-notice process

### Monetization & Entitlements
- [ ] Plan definitions & entitlement enforcement: Free, Pro, Studio (active listing caps, media limits, team seats, analytics depth, verification gating)
- [ ] Dev Plaza fee billing integration (subscriptions, boosts, verification application fees) — strictly separate from buyer–seller sales
- [ ] Listing boosts (7, 14, or 30 days, capped inventory per category/page, included monthly credits vs purchased boosts)
- [ ] Upgrade, downgrade, cancellation, and 7-day failed-renewal grace period handling

### Seller Dashboard
- [ ] Listing management & status overview
- [ ] Performance metrics (views, unique views, messages, outbound link clicks, conversion per plan)
- [ ] Plan usage, remaining active listing slots, and boost credits
- [ ] Verification status & application/renewal management
- [ ] External payment link status & health notices

### Admin Console
- [ ] Verification application queue (approve/reject with reason & appeal path)
- [ ] Listing review queue (flagged & exclusive sales) and badge issuance
- [ ] Reports, takedowns, and account suspension / enforcement ladder
- [ ] Featured / sponsored placement management
- [ ] Subscription / entitlement overrides
- [ ] Disable unsafe outbound payment links
- [ ] Core funnel & revenue analytics

### Policies & Legal Pages
- [ ] Terms of service (`/terms`)
- [ ] Privacy policy (`/privacy`)
- [ ] Acceptable use policy
- [ ] Ownership and licensing rules
- [ ] Off-platform payment disclaimer
- [ ] Copyright / takedown process page

---

## Pending — Later (Phase 2 & 3)

Items from [`PRODUCT.md`](../../PRODUCT.md) §6.3 and §14 (out of MVP scope).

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

- [ ] A new seller can register, verify phone, publish a clean Free listing, and appear in search.
- [ ] A buyer can search/filter, open the listing, see verification information, message the seller, and go through the external-link interstitial to a seller's checkout.
- [ ] A seller can apply for Verified Developer; an admin can approve or reject it; the badge appears on the profile and listings and unlocks Pro purchase.
- [ ] A seller can subscribe to Pro and use a boost credit; entitlements and caps are enforced; cancellation and failed renewal behave as specified.
- [ ] An exclusive App listing requires Ownership Check before going live.
- [ ] An admin can review reports, remove a listing, suspend a seller, and disable an unsafe payment link.
- [ ] Dev Plaza stores no buyer–seller payment details and every outbound checkout link shows the payment disclaimer.
- [ ] Seller dashboard shows views, messages, and outbound link clicks; Admin analytics shows core funnel and revenue metrics.
