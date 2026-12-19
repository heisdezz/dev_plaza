# Admin Console & Policy Pages

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Adds the role-gated **Admin Console** (`/admin`) with overview funnel & revenue KPIs plus moderation queues for verification applications, listings & badge issuance, reports/takedowns, payment-link disabling, and user suspension/entitlement overrides. Also ships all six MVP policy pages and idempotent development seed data.

## Key files

- `backend/internal/api/admin.go` — admin-only endpoints (checks `role == "admin"` or PocketBase superuser): overview, verification queue/review, listings review/feature/badges, payment-link disable/enable, badge queue/review, reports queue/resolve, users list/override/suspend.
- `backend/internal/seed/seed.go` — idempotent dev seed data (3 sellers, 6 listings including 1 `in_review` exclusive sale, sample thread/messages, notifications, pending verification/badge/report items, billing events, and promotes `desto4q+user1@gmail.com` to admin/Pro/Tier 1).
- `src/routes/_app.admin.tsx` — tabbed admin console with KPI cards and moderation tables.
- `src/components/layout/policy-page.tsx` + `src/routes/terms.tsx`, `privacy.tsx`, `policies.acceptable-use.tsx`, `policies.ownership.tsx`, `policies.payment-disclaimer.tsx`, `policies.takedown.tsx`.

## Verification

Smoke test confirmed non-admin users receive `403` from `/api/dev-plaza/admin/overview`, and `vite build` + `tsgo --noEmit` succeed cleanly.
