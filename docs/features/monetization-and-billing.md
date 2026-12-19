# Monetization, Boosts & Seller Analytics

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Implements Dev Plaza's own revenue model (strictly separate from buyer–seller transactions): **Free / Pro / Studio** plans with verification gating, active listing caps, expiry windows (60/90 days), renewal, listing boosts (7/14/30 days using credits or dev checkout), cancellation, 7-day failed-renewal grace period simulation, and upgraded seller dashboard KPIs & management table.

## Key files

- `backend/internal/plans/plans.go` — Free/Pro/Studio limits, boost pricing, and verification fee definitions.
- `backend/internal/api/billing.go` — `GET /api/dev-plaza/plans`, `POST /api/dev-plaza/billing/subscribe`, `/cancel`, and `/simulate-failed-renewal`.
- `backend/internal/api/listings.go` — active cap enforcement, automated expiry stamping, `POST /api/dev-plaza/listings/{id}/renew`, and `POST /api/dev-plaza/listings/{id}/boost`.
- `src/routes/_app.dashboard.billing.tsx` — plan comparison, tier-locked upgrade CTA, grace-period alert, dev billing controls, and billing history table.
- `src/routes/_app.dashboard.index.tsx` — upgraded seller dashboard with active-slot progress bar, views/outbound-clicks/threads KPIs, disabled-link alerts, management table, renew, boost dialog, and badge-request dialog.

## Verification

Smoke test verified Tier 0 Pro rejection (`403`), Studio credit boost deduction, simulated 7-day failed-renewal grace period, and subscription cancellation.
