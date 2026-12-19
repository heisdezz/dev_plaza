# Listing Management (Seller)

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Creates the `listings` data model and the seller-side listing workflow: a dashboard listing the seller's listings with status actions, a create form, and an edit form covering basics, pricing, technical details, rights/handover, optional live-app metrics, and checkout links.

## Key files

### Backend
- `backend/migrations/1766200000_listings.go` — creates the `listings` collection (seller relation, basics, pricing, technical, rights/handover, live-app metrics, checkout, lifecycle status, views, timestamps) with seller-owned rules:
  - `listRule`: `status = "active"` (public browse)
  - `viewRule`: active or owner
  - `createRule`: authenticated and `seller = @request.auth.id`
  - `updateRule`/`deleteRule`: owner only
  - indexes on `seller`, `status`, `type`

### Frontend
- `src/lib/validations/listing.ts` — Zod schema + defaults for the listing form.
- `src/lib/listings.ts` — status labels, categories, array/number coercion, and price formatting.
- `src/components/listings/listing-form.tsx` — shared create/edit form (RHF + zod, Base UI Select/Switch/Checkbox, image uploads via FormData).
- `src/routes/_app.dashboard.tsx` + `_app.dashboard.index.tsx` + `_app.dashboard.new.tsx` + `_app.dashboard.$id.edit.tsx` — seller dashboard (`/dashboard`), create (`/dashboard/new`), and edit (`/dashboard/$id/edit`).
- `src/routes/_app.tsx` — dashboard navigation entry.

## Behavior & contracts

- Saving a listing keeps it a **draft**; publishing requires the ownership declaration and sets:
  - `active` for multi-buyer licence listings,
  - `in_review` for exclusive or contact-only sales (manual review to come).
- Tags and stack are comma-separated inputs stored as JSON string arrays.
- Images: up to 5 (JPEG/PNG/WebP/GIF, 5 MB each); selecting new images on edit replaces the previous ones.
- Payment links are validated as HTTPS URLs client-side and by PocketBase's URL field.
- Status actions from the dashboard: pause, activate, mark sold, delete.

## Verification

1. `cd backend && go build ./...`, `bun run typecheck`, `bun run build` pass.
2. On a fresh instance: a seller can create/update/delete their own listing; creating with another seller's id is rejected.
3. Guests can list only `active` listings; drafts and paused listings stay visible to their owner only.

## Limitations & follow-ups

- Renewal/expiry (60/90 days), automated submission checks, and the admin review queue are not implemented yet.
- Images only (no video), no per-plan media limits.
- No public marketplace browse/detail pages yet (rules are already in place for them).
- Listing views counter is present but not yet incremented.
