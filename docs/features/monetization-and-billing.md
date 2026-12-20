# Monetization, Boosts & Seller Analytics

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Implements Dev Plaza's own revenue model (strictly separate from buyer–seller transactions): **Free / Pro / Studio** plans with verification gating, active listing caps, expiry windows (60/90 days), renewal, listing boosts (7/14/30 days using credits or dev checkout), cancellation, 7-day failed-renewal grace period simulation, and upgraded seller dashboard KPIs & management table.

## Key files

- `backend/migrations/1766400000_plans_collection.go` — adds the admin-managed `plans` collection (seeded with Free/Pro/Studio) and relaxes `users.plan` from a fixed `SelectField` to a `TextField` (preserving existing user plans and rebuilding the `public_profiles` view).
- `backend/internal/plans/plans.go` — plan `Spec` struct, DB-backed loaders (`LoadActive`, `FindBySlug`, `GetFromApp`), built-in fallbacks, boost pricing, and verification fee definitions.
- `backend/internal/api/admin_plans.go` — admin CRUD endpoints (`GET/POST /api/dev-plaza/admin/plans`, `POST /plans/{id}/update`, `DELETE /plans/{id}`) with audit logging and safe delete guards.
- `backend/internal/api/billing.go` — `GET /api/dev-plaza/plans` (reads active plans from DB), `POST /api/dev-plaza/billing/subscribe`, `/cancel`, and `/simulate-failed-renewal`.
- `backend/internal/api/listings.go` — active cap enforcement, automated expiry stamping, `POST /api/dev-plaza/listings/{id}/renew`, and `POST /api/dev-plaza/listings/{id}/boost`.
- `src/routes/_app.dashboard.billing.tsx` — dynamic plan comparison fetched from `GET /api/dev-plaza/plans`, tier-locked upgrade CTA, grace-period alert, dev billing controls, and billing history table.
- `src/routes/_app.dashboard.index.tsx` — upgraded seller dashboard with active-slot progress bar, views/outbound-clicks/threads KPIs, disabled-link alerts, management table, renew, boost dialog, and badge-request dialog.

## Verification

Smoke test verified Tier 0 Pro rejection (`403`), Studio credit boost deduction, simulated 7-day failed-renewal grace period, and subscription cancellation.
