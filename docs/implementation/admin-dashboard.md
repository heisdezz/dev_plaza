# Admin Dashboard — Implementation Plan

- **Status:** Done (implemented 2026-12-20 — see [`../features/admin-dashboard.md`](../features/admin-dashboard.md))
- **Date:** 2026-12-20
- **Scope:** Backend, Frontend, Database / Migrations, Security
- **Related docs:** [`../../PRODUCT.md`](../../PRODUCT.md) (§6.1, §8.3, §9, §10.4, §12, §13), [`../features/admin-and-policies.md`](../features/admin-and-policies.md), [`../architecture.md`](../architecture.md)

---

## 1. Context & Current State Audit

An initial MVP admin console already exists as a single tabbed route (`src/routes/_app.admin.tsx`) backed by `backend/internal/api/admin.go`. Before upgrading it into a full production-ready **Admin Dashboard**, here is what is currently implemented vs. the gaps identified during codebase exploration.

### What exists today
- **Frontend:** `src/routes/_app.admin.tsx` (`/admin`) behind `_app` auth guard + client-side `role === 'admin'` check. Five tabs (`verification`, `listings`, `badges`, `reports`, `users`) and 5 KPI cards.
- **Navigation:** Conditional links in `src/components/dashboard/app-sidebar.tsx` (`Admin console`) and `src/components/layout/public-shell.tsx` (`Admin` button).
- **Backend:** `/api/dev-plaza/admin/*` protected by `requireAdmin()` (`e.HasSuperuserAuth() || e.Auth.GetString("role") == "admin"`):
  - `GET /overview`
  - `GET /verification`, `POST /verification/{id}/review`
  - `GET /listings`, `POST /listings/{id}/review`, `POST /listings/{id}/payment-link`
  - `GET /badges`, `POST /badges/{id}/review`
  - `GET /reports`, `POST /reports/{id}/resolve`
  - `GET /users`, `POST /users/{id}/update`
- **Collections:** `users` (extended), `listings` (extended), `verification_applications`, `badge_applications`, `reports`, `boosts`, `billing_events`, `outbound_clicks`.
- **Seed data:** `backend/internal/seed/seed.go` promotes dev user `desto4q+user1@gmail.com` to admin and seeds pending queue items + billing events.

### Gaps & issues to resolve

| Severity | Area | Finding |
| :--- | :--- | :--- |
| **P0 — Security** | Direct DB API | No `OnRecord*` hooks protect privileged fields on `users` (`role`, `plan`, `planStatus`, `boostCredits`, `verificationTier`, `verificationExpiresAt`, `suspended`, `suspendedReason`) or `listings` (`badges`, `featured`, `isBoosted`, `boostExpiresAt`, `sponsoredLabel`, `paymentLinkDisabled`, `paymentLinkDisabledReason`, `views`, `uniqueViews`, `outboundClicks`). Users can update their own records via `id = @request.auth.id` / `seller = @request.auth.id`. |
| **P0 — Integrity** | Validation | `POST /badges/{id}/review` and `POST /reports/{id}/resolve` do not validate enum inputs and ignore `app.Save(rec)` errors. `POST /users/{id}/update` does not validate `role`, `plan`, `verificationTier`, or negative `boostCredits`, and allows admin self-demotion/self-suspension. |
| **P1 — Spec** | Boost forfeiture | Removing a listing (`admin.go`) sets `isBoosted = false` and `featured = false` but leaves `boosts` records `active` instead of `forfeited` and does not clear `sponsoredLabel` or `boostExpiresAt` (`PRODUCT.md` §10.4). |
| **P1 — Spec** | Auditability | No `admin_audit_logs` collection exists. `badge_applications` and `reports` lack `reviewedBy` / `resolvedBy` fields. |
| **P1 — UX** | Destructive actions | All frontend buttons fire hardcoded strings (e.g. `'Safety review'`, `'Policy violation'`, `plan: 'pro', boostCredits: 5`) with no confirmation dialogs, no custom note/reason inputs, and no per-row loading states. |
| **P1 — UX** | Layout & nav | Standalone header instead of a dedicated sidebar shell with sub-routes; refreshing loses active tab. |
| **P1 — Scale** | Tables & API | No pagination, search, filter, or sort on any endpoint (hardcoded 100/150 limits). `@tanstack/react-table` is installed but unused. N+1 user/listing lookups in `verification`, `listings`, and `badges`. Empty slices return JSON `null` instead of `[]`. |
| **P2 — Features** | Missing views | No KYC document viewer (`documentFile`), no billing/boosts view, no outbound link-health / clicks view, no reported-target preview drawer (listing/user/message/link), no badge revocation, no appeals/counter-notice queue, no time-series analytics charts. |
| **P2 — Polish** | Frontend bugs | Processed items still show action buttons; `badges` tab uses hardcoded `warning-light` status badge; `pause` & `grant_demo` backend actions have no UI buttons; KPI skeleton renders 4 cards while loaded grid renders 5; no tab empty/error states; unsuspending does not clear `suspendedReason`; granting a plan does not set `planPeriodEnd`. |

---

## 2. Goals & Non-Goals

### Goals
1. **Harden backend security** so privileged `users` and `listings` fields can only be changed by server-side logic or admins.
2. **Make every admin action auditable** with an immutable `admin_audit_logs` collection and actor tracking (`reviewedBy` / `resolvedBy`).
3. **Upgrade the UI into a full nested Admin Dashboard** (`/admin/*`) using the project's standard stack (`shadcn/ui`, `ReUI`, `@tanstack/react-table`, `react-hook-form + zod`, `date-fns`, `use-debounce`, `sonner`).
4. **Replace hardcoded mutations** with proper dialogs, custom reviewer notes/reasons, confirmation for destructive actions, and clear per-row pending states.
5. **Add missing operational views** required by `PRODUCT.md`: Billing & Boosts ledger, Outbound Link Health, Reported Target Preview, Appeals, Audit Log, and Funnel/Revenue Analytics.

### Non-Goals
- Buyer–seller payment processing, escrow, payouts, or transaction refunds (explicitly out of scope per `PRODUCT.md` §6.2).
- Multi-role internal staff RBAC beyond `admin` / superuser (Phase 3 candidate in `PRODUCT.md` §6.3).
- Automated third-party KYC vendor integration or live Paystack webhook wiring (tracked separately in `status.md`).

---

## 3. Information Architecture & Routes

All admin routes sit under `/admin` via a dedicated layout route (`src/routes/_app.admin.tsx`) with a sidebar shell, breadcrumbs, `UserMenu`, live pending-queue count badges, and a link back to the seller dashboard and marketplace.

| Route | Nav Group | Purpose |
| :--- | :--- | :--- |
| `/admin` | Overview | KPI cards, North Star metric (**Weekly qualified connections**), time-series charts (signups, listings, revenue by kind, connections), queue backlog shortcuts, and recent audit activity. |
| `/admin/verification` | Moderation | Tier 1 & Tier 2 verification queue. Filter by status/tier, inspect applicant details, clickable `workLink`, protected `documentFile` preview/download, approve/reject dialog with required rejection note. |
| `/admin/listings` | Moderation | Full catalog & review queue. Filter by status (`in_review`, `active`, `paused`, `removed`, etc.), `exclusive`, `flagged`, `featured`, `paymentLinkDisabled`. Actions: approve, pause, remove (forfeits active boosts), feature/unfeature + sponsored label, grant **and revoke** badges (`ownership`/`build`/`demo`), disable/enable payment link with reason, inspect `autoCheckNotes`, link to public listing & seller. |
| `/admin/badges` | Moderation | Listing badge application queue (`ownership`, `build`, `demo`). Clickable `evidenceUrl`, listing preview link, approve/reject dialog with reviewer note. |
| `/admin/reports` | Moderation | Reports, takedowns, and appeals queue. Prioritized by `severity` (`urgent` first). Preview drawer showing reported target context (listing, user, message/thread, or outbound link). Actions: mark `reviewing`, `resolve`, `dismiss` with resolution note, plus quick-action links (remove listing, disable link, suspend user). Handle copyright counter-notice / appeal status updates. |
| `/admin/users` | Operations | User directory & entitlement overrides. Search by name/email/phone, filter by role, verification tier, plan, or suspended status. Edit dialog: `role` (with self-demotion guard), `plan` (`free`/`pro`/`studio` with optional `planPeriodEnd`), `boostCredits` (non-negative int), `verificationTier` (with expiry update), suspend/unsuspend with reason (pauses active listings on suspend; clears reason on unsuspend). |
| `/admin/billing` | Operations | Read-only ledger of `billing_events` (filter by `kind`, `status`, date range) and `boosts` (filter by `status`: `active`/`expired`/`forfeited`, `source`: `credit`/`purchase`). |
| `/admin/links` | Operations | Outbound payment-link health & `outbound_clicks` log grouped by destination domain and listing. Flag suspicious/high-click domains and toggle `paymentLinkDisabled` with reason. |
| `/admin/audit` | System | Immutable audit log of every admin mutation. Filter by actor, action, target type, target ID, and date range, with before/after JSON diff drawer. |

---

## 4. Security & Data Integrity Requirements (P0)

1. **Protect privileged fields via PocketBase hooks** (`backend/internal/api/security.go` or alongside existing `OnRecordValidate` hooks):
   - Register `OnRecordUpdateRequest("users")` and `OnRecordCreateRequest("users")` (and `OnRecordValidate` if needed with internal context flag or request check) so non-admin, non-superuser requests **cannot change**:
     - `role`, `plan`, `planStatus`, `planPeriodEnd`, `boostCredits`, `verificationTier`, `verificationExpiresAt`, `suspended`, `suspendedReason`
     - On create: force defaults (`role = "user"`, `plan = "free"`, `planStatus = "active"`, `boostCredits = 0`, `verificationTier = 0`, `suspended = false`).
   - Register `OnRecordUpdateRequest("listings")` and `OnRecordCreateRequest("listings")` so non-admin, non-superuser requests **cannot change**:
     - `badges`, `badgesVerifiedAt`, `badgeVersion`, `featured`, `isBoosted`, `boostExpiresAt`, `sponsoredLabel`, `paymentLinkDisabled`, `paymentLinkDisabledReason`, `views`, `uniqueViews`, `outboundClicks`, `flaggedReason`, `autoCheckNotes`, `soldAt`.
   - Ensure internal Go handlers that legitimately update these fields (e.g., billing checkout, verification approval, boost activation, view/outbound tracking, admin endpoints) continue to work by using `app.Save(...)` / `app.SaveNoValidate(...)` directly (which bypasses HTTP `*Request` hooks).
2. **Strict validation & error handling** in `backend/internal/api/admin.go`:
   - `POST /verification/{id}/review`: `decision` must be `"approved"` or `"rejected"`; require non-empty `note` when rejecting. Return error if `app.Save` fails.
   - `POST /badges/{id}/review`: `decision` must be `"approved"` or `"rejected"`; set `reviewedBy = e.Auth.Id` and `reviewedAt`; check `app.Save` error.
   - `POST /reports/{id}/resolve`: `status` must be `"reviewing"`, `"resolved"`, or `"dismissed"`; set `resolvedBy = e.Auth.Id` and `resolvedAt` (when `resolved`/`dismissed`); check `app.Save` error.
   - `POST /users/{id}/update`: validate `role` ∈ `{user, admin}`, `plan` ∈ `{free, pro, studio}`, `verificationTier` ∈ `{0, 1, 2}`, `boostCredits >= 0`. Reject self-demotion and self-suspension (`targetID == e.Auth.Id`). Clear `suspendedReason` when `suspended == false`. When changing `plan` to `pro`/`studio`, set `planPeriodEnd` (default +30 days if not supplied) and `planStatus = "active"`.
   - `POST /listings/{id}/payment-link`: require non-empty `reason` when `disabled == true`; clear `paymentLinkDisabledReason` when re-enabling.
   - Always initialize response slices (`out := make([]map[string]any, 0, len(records))`) so empty results serialize as `[]`.
3. **Complete boost forfeiture on listing removal**:
   - When `action == "remove"`, set `isBoosted = false`, `boostExpiresAt = ""`, `featured = false`, `sponsoredLabel = ""`, and update all matching `boosts` records where `listing = {id} AND status = "active"` to `status = "forfeited"`.
4. **Protected KYC document access**:
   - Serve `verification_applications.documentFile` solely through `GET /api/dev-plaza/admin/verification/{id}/document` behind `requireAdmin()`, with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. Log an audit entry on every document view.
5. **No silent failures**:
   - Return structured JSON errors (`{ error: "..." }`) with appropriate HTTP status codes (`400`, `401`, `403`, `404`, `409`, `500`).

---

## 5. Database / Migration Changes

Add a new Go migration in `backend/migrations/` (following the existing timestamp convention, e.g. `1766300000_admin_dashboard.go`).

### 5.1 New collection: `admin_audit_logs`
Locked down so no client can read/write directly via PocketBase REST API (`ListRule`, `ViewRule`, `CreateRule`, `UpdateRule`, `DeleteRule` all `nil`); accessed only via `/api/dev-plaza/admin/audit`.

| Field | Type | Notes |
| :--- | :--- | :--- |
| `actor` | Relation (`users`) | Admin who performed the action |
| `actorEmail` | Text | Snapshot in case user is deleted |
| `action` | Text | e.g. `verification.approved`, `listing.removed`, `listing.badge_revoked`, `user.suspended`, `payment_link.disabled`, `kyc.viewed` |
| `targetType` | Text | `verification` \| `listing` \| `badge` \| `report` \| `user` \| `link` |
| `targetId` | Text | Record ID of the target |
| `summary` | Text | Human-readable short description |
| `reason` | Text | Optional moderator note / reason |
| `before` | JSON | Previous relevant state snapshot |
| `after` | JSON | Updated relevant state snapshot |
| `created` | Autodate | Indexed for descending log view |

### 5.2 Extensions to existing collections
- **`badge_applications`:** add `reviewedBy` (Relation → `users`, optional).
- **`reports`:**
  - add `resolvedBy` (Relation → `users`, optional).
  - add `appealStatus` (Select: `none`, `pending`, `upheld`, `rejected`, default `none`).
  - add `appealNote` (Text, optional).
  - add `appealedAt` (Date, optional).

### 5.3 Recommended indexes
- `admin_audit_logs`: `(action)`, `(targetType, targetId)`, `(actor)`, `(created)`
- `reports`: `(status, severity, created)`
- `verification_applications`: `(status, created)`
- `badge_applications`: `(status, created)`
- `listings`: `(status, featured, created)`
- `billing_events`: `(kind, status, created)`
- `outbound_clicks`: `(listing, created)`, `(domain, created)`

---

## 6. Backend API Contract (`/api/dev-plaza/admin/*`)

All endpoints require `requireAdmin()`.

### Shared pagination & filtering contract
For list endpoints, support query params:
- `page` (default `1`, min `1`)
- `perPage` (default `20`, max `100`)
- `q` (search substring, parameterized with PocketBase `dbx.Params`)
- `sort` (whitelisted per endpoint, prefixed `-` for desc)
- Endpoint-specific filters (e.g. `status`, `tier`, `plan`, `kind`, `severity`, `targetType`, `flagged`, `exclusive`, `disabled`)

Standard list response:
```json
{
  "items": [],
  "page": 1,
  "perPage": 20,
  "totalItems": 0,
  "totalPages": 0
}
```

Batch-load related records (`users`, `listings`) by unique IDs with a single query per collection instead of per-row N+1 lookups.

### Endpoint matrix

| Method & Path | Status | Purpose / Changes |
| :--- | :--- | :--- |
| `GET /overview` | Upgrade | Add pending counts for all 3 queues (`verification`, `badges`, `reports` + `urgentReports`), `revenueByKind` (`subscription`, `boost`, `verification`), and `weeklyQualifiedConnections` (North Star). |
| `GET /analytics?range=7d\|30d\|90d` | **New** | Time-series buckets (signups, new listings, outbound clicks, message threads, paid revenue by kind) + trust metrics (verification approval rate, median report resolution hours, report rate per 1,000 listings). |
| `GET /verification` | Upgrade | Paginated, filter by `status`/`tier`/`q`. Include `feePaid`, `notes`, `reviewerNote`, `reviewedBy`, `reviewedAt`, `hasDocument` (bool), `created`. |
| `GET /verification/{id}/document` | **New** | Stream protected `documentFile` to admin with `Cache-Control: no-store`; writes `kyc.viewed` audit log. |
| `POST /verification/{id}/review` | Upgrade | Strict validation, required note on reject, audit log. |
| `GET /listings` | Upgrade | Paginated, filter by `status`, `type`, `saleModel`, `flagged`, `featured`, `paymentLinkDisabled`, `q`. Return parsed `badges` array (not raw JSON string), `paymentLinkDisabledReason`, `autoCheckNotes`, `boostExpiresAt`, `expiresAt`, `sponsoredLabel`, `views`, `uniqueViews`, `outboundClicks`. |
| `POST /listings/{id}/review` | Upgrade | Add `sponsoredLabel` option for `feature`; forfeit active `boosts` on `remove`; audit log for every action. |
| `POST /listings/{id}/badges/revoke` | **New** | Body `{ badge: "ownership"\|"build"\|"demo", reason: string }`. Removes badge, clears `badgesVerifiedAt` if empty, notifies seller, writes audit log. |
| `POST /listings/{id}/payment-link` | Upgrade | Require reason on disable, clear reason on enable, audit log. |
| `GET /badges` | Upgrade | Paginated, filter by `status`/`badge`/`q`. Include `applicant` summary, `reviewedBy`, `reviewedAt`, `created`. |
| `POST /badges/{id}/review` | Upgrade | Strict validation, set `reviewedBy`, check save error, audit log. |
| `GET /reports` | Upgrade | Paginated, filter by `status`/`severity`/`targetType`/`appealStatus`/`q`, default sort urgent open first. Include `reporter` summary, `resolvedBy`, `resolvedAt`, appeal fields. |
| `GET /reports/{id}/context` | **New** | Fetch read-only preview of reported target (listing summary, user profile/plan/status, message thread excerpt, or link click count/domain). |
| `POST /reports/{id}/resolve` | Upgrade | Strict validation (`reviewing`/`resolved`/`dismissed`), support appeal resolution (`appealStatus`), set `resolvedBy`, check save error, audit log. |
| `GET /users` | Upgrade | Paginated, filter by `role`/`plan`/`verificationTier`/`suspended`/`q`. Include listing count and open report count if cheap. |
| `POST /users/{id}/update` | Upgrade | Strict validation, self-demotion/self-suspension guard, clear `suspendedReason` on unsuspend, set `planPeriodEnd` on paid plan grant, audit log. |
| `GET /billing` | **New** | Paginated `billing_events` filtered by `kind`/`status`/`user`/`q`, plus summary totals. |
| `GET /boosts` | **New** | Paginated `boosts` filtered by `status`/`source`/`q` joined with listing title & user email. |
| `GET /links` | **New** | Aggregated outbound link health & `outbound_clicks` (top domains, click counts per listing, disabled status, report count). |
| `GET /audit` | **New** | Paginated `admin_audit_logs` filtered by `actor`/`action`/`targetType`/`targetId`/`q`. |

---

## 7. Frontend Architecture & Components

Follow [`../../AGENTS.md`](../../AGENTS.md) — reuse installed libraries rather than writing custom logic.

### Packages
- **Already installed:** `@tanstack/react-table`, `@tanstack/react-query`, `axios`, `react-hook-form`, `@hookform/resolvers`, `zod`, `date-fns`, `use-debounce`, `sonner`, `lucide-react`, shadcn/ui (`base-nova`), ReUI.
- **To add:** shadcn `chart` (Recharts) for overview/analytics charts, plus any missing shadcn primitives (`breadcrumb`, `alert-dialog`, `drawer`/`sheet` if not yet tailored).

### Planned file layout
```text
src/
├── lib/
│   ├── admin.ts                       # Typed API wrappers & response/filter types for /api/dev-plaza/admin/*
│   └── validations/admin.ts           # Zod schemas for review, suspend, user update, link disable, revoke badge dialogs
├── components/admin/
│   ├── admin-sidebar.tsx              # Dedicated admin sidebar with queue count badges & grouped nav
│   ├── admin-data-table.tsx           # Reusable TanStack Table wrapper (search w/ use-debounce, filter slot, server pagination, empty/error/loading states)
│   ├── moderation-dialog.tsx          # Shared dialog (optional/required reason textarea + confirm button + pending state)
│   ├── report-context-drawer.tsx      # Side sheet previewing reported listing/user/message/link
│   ├── user-edit-dialog.tsx           # RHF + Zod form for role, plan, period end, boostCredits, verificationTier, suspend
│   ├── listing-actions-menu.tsx       # Action dropdown (approve, pause, remove, feature/sponsored, grant/revoke badges, link toggle)
│   └── audit-diff-drawer.tsx          # Before/after snapshot inspector for audit log rows
└── routes/
    ├── _app.admin.tsx                 # Layout shell (role gate + AdminSidebar + header + <Outlet />)
    ├── _app.admin.index.tsx           # Overview & analytics charts + recent audit feed
    ├── _app.admin.verification.tsx    # Verification queue
    ├── _app.admin.listings.tsx        # Listings review & catalog management
    ├── _app.admin.badges.tsx          # Badge applications queue
    ├── _app.admin.reports.tsx         # Reports, takedowns & appeals queue
    ├── _app.admin.users.tsx           # Users & entitlement overrides
    ├── _app.admin.billing.tsx         # Billing events & boosts ledger
    ├── _app.admin.links.tsx           # Outbound payment-link health & click log
    └── _app.admin.audit.tsx           # Immutable audit log viewer
```

### UX standards across all admin routes
- URL search params (`validateSearch`) drive `page`, `q`, `status`, and active filters so links are shareable and survive refresh.
- Action buttons are **status-aware** (e.g., pending/open items show review actions; already-processed items show read-only status + reviewer/date, or secondary actions like reopen/revoke).
- Destructive actions (`Remove listing`, `Suspend user`, `Disable link`, `Revoke badge`, `Change role`) always open a confirmation dialog with a reason input and per-action toast feedback.
- Distinct loading skeleton matching the real layout, empty state messages, and error state with a retry button.
- Responsive layout: sidebar collapses to a sheet on mobile; tables scroll horizontally inside their container.

---

## 8. Phased Implementation Plan

1. **Phase 1 — Security & Backend Hardening**
   - Add `OnRecordCreateRequest` / `OnRecordUpdateRequest` hooks protecting privileged `users` and `listings` fields.
   - Fix input validation, error checking, empty `[]` slices, self-protection guards, `suspendedReason` clearing, `planPeriodEnd` setting, and complete boost forfeiture on listing removal.
   - Replace N+1 lookups with batch map loaders.
2. **Phase 2 — Migrations & Audit Logging**
   - Add migration for `admin_audit_logs`, `badge_applications.reviewedBy`, `reports.resolvedBy` + appeal fields, and indexes.
   - Add a small `logAdminAction(app, e, ...)` helper in `backend/internal/api/admin_audit.go` and call it from every mutating admin endpoint (and KYC document reads).
3. **Phase 3 — Expanded Admin API & Analytics**
   - Add shared pagination/filter helper and upgrade existing 6 list endpoints.
   - Implement new endpoints: `/analytics`, `/verification/{id}/document`, `/listings/{id}/badges/revoke`, `/reports/{id}/context`, `/billing`, `/boosts`, `/links`, `/audit`.
4. **Phase 4 — Frontend Admin Shell & Core Queues**
   - Add `src/lib/admin.ts`, `src/lib/validations/admin.ts`, `AdminSidebar`, and `<AdminDataTable>` (using `@tanstack/react-table`).
   - Convert `src/routes/_app.admin.tsx` into the nested layout shell.
   - Build `/admin` (overview + Recharts analytics), `/admin/verification`, `/admin/listings`, `/admin/badges`, `/admin/reports`, and `/admin/users` with proper dialogs, previews, and URL-synced filters.
5. **Phase 5 — Operational Views, Verification & Docs**
   - Build `/admin/billing`, `/admin/links`, and `/admin/audit`.
   - Run full verification checklist below.
   - Update `docs/features/admin-and-policies.md` (or add `docs/features/admin-dashboard.md`), `docs/features/README.md`, and `docs/implementation/status.md`, then commit in logical feature-sized commits.

---

## 9. Verification Checklist

### Security & API
- [ ] Non-admin user receives `403` from all `/api/dev-plaza/admin/*` endpoints (including `/audit`, `/billing`, `/links`, `/verification/{id}/document`).
- [ ] Unauthenticated request receives `401`.
- [ ] Regular user attempting `PATCH /api/collections/users/records/{self}` with `{ role: "admin" }`, `{ plan: "studio" }`, `{ boostCredits: 99 }`, or `{ verificationTier: 2 }` cannot mutate those fields.
- [ ] Seller attempting `PATCH /api/collections/listings/records/{own}` with `{ featured: true }`, `{ badges: ["ownership"] }`, or `{ paymentLinkDisabled: false }` cannot mutate those fields.
- [ ] Admin cannot demote or suspend their own account (`400`/`403`).
- [ ] Removing a boosted listing marks matching `boosts` records as `forfeited` and clears `isBoosted`, `boostExpiresAt`, `featured`, `sponsoredLabel`.
- [ ] Invalid enums (`decision: "bogus"`, `boostCredits: -1`, `role: "owner"`) return `400`.
- [ ] Empty list responses return `items: []` (not `null`).
- [ ] Every mutating admin action writes an `admin_audit_logs` record with `actor`, `action`, `targetType`, `targetId`, `before`, `after`, and `reason`.
- [ ] `go build ./...` / `go test ./...` pass in `backend/`.

### Frontend & UX
- [ ] `bun run typecheck` (`tsgo --noEmit`) and `bun run build` pass.
- [ ] Refreshing any `/admin/*` sub-route preserves the route and URL filter state.
- [ ] Search (debounced), status/facet filters, sort, and pagination work across all tables.
- [ ] Every destructive action prompts for confirmation + reason, disables the submit button while pending, shows a specific toast, and refreshes queue badges & audit feed.
- [ ] Processed verification/badge/report rows display status + reviewer/date instead of duplicate pending action buttons.
- [ ] Mobile viewport renders cleanly with collapsible sidebar and scrollable tables.
- [ ] Non-admin users visiting `/admin/*` see the access-denied screen cleanly without firing admin API requests.

---

## 10. Open Decisions

1. **Analytics chart library:** Confirm adding shadcn `chart` (backed by `recharts`) for `/admin` overview charts.
2. **KYC document retention & preview:** Currently `documentFile` is protected and unused in dev-mode verification; confirm whether to render inline image/PDF preview inside a dialog or download-only, and finalize retention period (`PRODUCT.md` §17 #7).
3. **Appeals submission UI:** Should sellers get a self-service "Submit appeal" button on removed/paused listings and upheld reports as part of this upgrade, or keep appeals admin-only (entered from support email) for now?
