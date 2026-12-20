# Feature Documentation

Each completed feature in **Dev Plaza** has its own document in this folder. A feature doc is added when a feature is finished and verified, and linked from the corresponding entry in [`../implementation/status.md`](../implementation/status.md).

## Completed features

| Feature | Summary | Status | Doc |
| :--- | :--- | :--- | :--- |
| App Scaffold & Shared Config | TanStack Start frontend, PocketBase Go backend, shared `app.config.json`, `/api/app-info` endpoint, and starter health-check page | Done | [app-scaffold.md](./app-scaffold.md) |
| UI Stack & Frontend Libraries | shadcn/ui + ReUI, TanStack Query, axios, zustand, react-hook-form + zod, sonner, TanStack Table, date-fns, use-debounce, `tsgo` typecheck | Done | [ui-stack.md](./ui-stack.md) |
| Authentication & Tier 0 Verification | Email/password auth, session store, protected routes, email verification, password reset, and custom phone OTP verification | Done | [auth.md](./auth.md) |
| Developer Profile | Editable profile fields (headline, bio, skills, links, location, timezone, response time, open-to-collaborate) with a `/dashboard/profile` settings page and dev-mode OTP display | Done | [developer-profile.md](./developer-profile.md) |
| Public Developer Profile | Public `/developers/$id` page backed by a privacy-safe `public_profiles` SQL view collection | Done | [public-profile.md](./public-profile.md) |
| Listing Management (Seller) | `listings` collection, seller dashboard, and create/edit forms with status actions | Done | [listing-management.md](./listing-management.md) |
| Marketplace Discovery & Search | Public home, `/listings` search/filters/sort with capped sponsored slots, `/listings/$id` detail, view/outbound tracking, and safety interstitial | Done | [discovery-and-search.md](./discovery-and-search.md) |
| Messaging & Notifications | In-app threads & messages (rate-limited, block/report) plus notification center | Done | [messaging-and-notifications.md](./messaging-and-notifications.md) |
| Verification Tiers, Badges & Reporting | Basic/Tier 1/Tier 2 verification, listing check badges, reputation summary, and report/takedown dialog | Done | [verification-and-trust.md](./verification-and-trust.md) |
| Monetization, Boosts & Seller Analytics | Free/Pro/Studio plans, verification gating, boosts, renewal/expiry, 7-day grace period, and dashboard KPIs | Done | [monetization-and-billing.md](./monetization-and-billing.md) |
| Admin Console & Policy Pages | Role-gated `/admin` queues & analytics, all 6 policy/legal pages, and idempotent dev seed data | Done | [admin-and-policies.md](./admin-and-policies.md) |
| Admin Dashboard & Security Hardening | Nested `/admin/*` sidebar dashboard, `/admin/login` (admin & superuser), privileged-field security hooks, audit logs, TanStack Table queues, Recharts analytics, KYC inline preview, billing/boosts/link-health views | Done | [admin-dashboard.md](./admin-dashboard.md) |

## Adding a new feature doc

When a feature is completed:

1. Create `docs/features/<feature-slug>.md` using the template below.
2. Add a row to the table above.
3. Move the item to **Done** in [`../implementation/status.md`](../implementation/status.md) and link to the new feature doc.

### Template

```markdown
# <Feature Name>

- **Status:** Done
- **Completed:** YYYY-MM-DD
- **Scope:** Frontend / Backend / Both

## Overview

Brief description of what the feature does and why it exists.

## Key files

- `path/to/file` — what it does

## Behavior & contracts

Endpoints, collections, routes, UI flows, or configuration introduced.

## Verification

How to verify the feature works (commands, manual checks, edge cases).

## Limitations & follow-ups

Known gaps or next steps not included in this iteration.
```
