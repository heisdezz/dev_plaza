# Verification Tiers, Badges, Trust & Reporting

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Implements Dev Plaza's two-level trust model — **account verification tiers** (Basic Tier 0, Verified Developer Tier 1, Verified Business Tier 2) and **listing check badges** (Ownership checked, Build checked, Demo checked) — plus reputation signals on public profiles and user/copyright reporting.

## Key files

- `backend/internal/api/verification.go` — `POST /api/dev-plaza/verification/apply` (captures dev-mode verification fee and records `billing_events`) and `POST /api/dev-plaza/badges/apply`.
- `src/lib/trust.ts` — plan specs, tier/badge labels, NGN formatter, and Zod report schema.
- `src/components/trust/badges.tsx` — `VerificationTierBadge`, `ListingCheckBadges`, and `SponsoredBadge`.
- `src/components/trust/report-dialog.tsx` — report modal for listings, messages, users, payment links, and copyright/takedown notices.
- `src/routes/_app.dashboard.verification.tsx` — tier overview, application form, disclaimer, and application history.
- `src/routes/developers.$id.tsx` — updated public profile with verification badge, reputation summary, active listings grid, `MessageDialog`, and `ReportDialog`.

## Verification

Smoke test verified Tier 1 application submission, billing event recording, and tier gating (`403` when a Tier 0 account tries to subscribe to Pro).
