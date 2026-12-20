# Admin Dashboard & Security Hardening

- **Status:** Done
- **Completed:** 2026-12-20
- **Scope:** Backend, Frontend, Database / Migrations, Security

## Overview

Upgrades the single-tab MVP admin console into a full nested **Admin Dashboard** (`/admin/*`) with a dedicated **`/admin/login`** sign-in flow (supporting both `role === "admin"` users and PocketBase `_superusers`), privileged-field protection hooks, immutable audit logging, pagination/filtering/search across every queue, Recharts analytics, inline KYC document preview, report target preview, and billing/boosts/link-health operational views.

## Key files

### Backend
- `backend/migrations/1766300000_admin_dashboard.go` — creates locked `admin_audit_logs`, adds `badge_applications.reviewedBy`, adds `reports.resolvedBy` + appeal fields (`appealStatus`, `appealNote`, `appealedAt`), and adds queue/analytics indexes.
- `backend/internal/api/security.go` — `RegisterSecurityHooks(app)` preventing non-admin clients from creating/updating privileged `users` (`role`, `plan`, `planStatus`, `planPeriodEnd`, `boostCredits`, `verificationTier`, `verificationExpiresAt`, `suspended`, `suspendedReason`) or `listings` (`badges`, `badgesVerifiedAt`, `badgeVersion`, `featured`, `isBoosted`, `boostExpiresAt`, `sponsoredLabel`, `paymentLinkDisabled`, `paymentLinkDisabledReason`, `views`, `uniqueViews`, `outboundClicks`, `flaggedReason`, `autoCheckNotes`) fields directly via REST.
- `backend/internal/api/admin_audit.go` — `logAdminAction`, shared `parsePageParams` / `paginatedResponse`, batch `loadRecordsMap`, JSON badge helpers, and `countRecords`.
- `backend/internal/api/admin.go` — hardened & expanded `/api/dev-plaza/admin/*` API:
  - Upgraded `GET /overview` (North Star `weeklyQualifiedConnections`, `revenueByKind`, queue counts, `urgentReports`, `pendingAppeals`).
  - New `GET /analytics?range=7d|30d|90d` (daily activity & revenue buckets + trust metrics).
  - New `GET /verification/{id}/document` (protected inline/download KYC stream with `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, and `kyc.viewed` audit log).
  - New `POST /listings/{id}/badges/revoke`, `GET /reports/{id}/context`, `GET /billing`, `GET /boosts`, `GET /links`, `GET /audit`, and `GET/POST /plans`, `POST /plans/{id}/update`, `DELETE /plans/{id}` (`backend/internal/api/admin_plans.go`).
  - Strict validation, error checks, self-demotion/self-suspension guard, complete boost forfeiture on listing removal, `suspendedReason` cleanup on unsuspend, `planPeriodEnd` assignment, batch lookups (no N+1), and `items: []` on empty lists.

### Frontend
- `src/lib/admin.ts` — typed API models, `isAdminRecord()` helper, `formatNgn`, `statusBadgeVariant`, `fetchKycDocumentBlob`, and `extractApiError`.
- `src/lib/validations/admin.ts` — Zod schemas for moderation notes and user edit form.
- `src/routes/admin.login.tsx` — dedicated `/admin/login` page supporting both `users` (`role === "admin"`) and PocketBase `_superusers` login; `src/components/auth/require-auth.tsx` redirects unauthenticated `/admin*` visits here; linked from `/login`.
- `src/components/admin/` — `AdminSidebar` (live pending queue badges), `AdminDataTable` (`@tanstack/react-table` v9 + `use-debounce` search + filters + pagination + empty/error/loading states), `ModerationDialog`, `KycPreviewDialog` (inline image/PDF preview + download), `ReportContextDrawer`, `UserEditDialog` (RHF + Zod), and `AuditDiffDrawer`.
- `src/routes/_app.admin.tsx` — nested sidebar layout shell with breadcrumbs, `UserMenu`, and admin access guard.
- `src/routes/_app.admin.*.tsx` — `/admin` (overview + Recharts analytics), `/admin/verification`, `/admin/listings`, `/admin/badges`, `/admin/reports`, `/admin/users`, `/admin/plans`, `/admin/billing`, `/admin/links`, and `/admin/audit`.

## Verification

1. Backend build & vet: `cd backend && go build ./... && go vet ./...`.
2. Automated smoke tests verified:
   - All 11 `/api/dev-plaza/admin/*` endpoints return `401` unauthenticated and `403` for non-admin users.
   - `admin_audit_logs` rejects direct REST reads (`403`).
   - User/listing REST privilege-escalation attempts on create and update are stripped by `RegisterSecurityHooks`.
   - All paginated endpoints return `items: []` (never `null`).
   - Validation rejects invalid badge revokes, missing disable reasons, invalid report statuses, and negative `boostCredits` (`400`).
   - Granting/revoking badges, toggling payment links, and removing a boosted listing (forfeiting active boosts) succeed and append entries to `admin_audit_logs`.
3. Frontend: `bun run typecheck` (`tsgo --noEmit`) and `bun run build` (client + SSR) succeed cleanly.

## Important note for live dev server

Restart the running PocketBase backend (`bun run pb:dev` / `bun run dev:all`) so migration `1766300000_admin_dashboard.go`, `RegisterSecurityHooks`, and the new `/api/dev-plaza/admin/*` routes are active on `127.0.0.1:8090`.
