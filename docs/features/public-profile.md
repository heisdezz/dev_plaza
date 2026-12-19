# Public Developer Profile

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Adds a public profile page at `/developers/$id` and a read-only `public_profiles` SQL view collection that exposes only safe profile fields. Private account data (email, phone, password hash, token key, verification flags) never leaves the PocketBase API.

## Key files

### Backend
- `backend/migrations/1766200100_public_profiles_view.go` — creates the `public_profiles` view collection:
  `SELECT id, name, avatar, headline, bio, skills, links, location, timezone, responseTime, openToCollaborate, created FROM users`
  with public `ListRule`/`ViewRule` (`""`). PocketBase regenerates the view's fields from the query on save (avatar becomes a file field, `created` an autodate), so no fields are declared manually.

### Frontend
- `src/routes/developers.$id.tsx` — public profile page: avatar (via `pb.files.getURL`), name, headline, open-to-collaborate and response-time badges, bio, location/timezone/member-since metadata, skill badges, social link buttons (GitHub/X/LinkedIn from `react-icons`, website from lucide), a disabled Message placeholder, and a payment-safety note.
- `src/routes/_app.dashboard.profile.tsx` — "View public profile" action on the profile settings page.
- `package.json` — adds `react-icons` (lucide-react v1 no longer ships brand icons).

## Behavior & contracts

- `GET /api/collections/public_profiles/records/{id}` returns only the projected fields; the record id equals the user id.
- Direct `users` collection access stays owner-only (`id = @request.auth.id`).
- The avatar file is served through the view (`/api/files/public_profiles/{id}/{filename}`), which PocketBase resolves back to the original user file; the view's public `ViewRule` governs access.
- View collections are read-only: create/update/delete requests are rejected by PocketBase.

## Verification

1. `cd backend && go build ./...`, `bun run typecheck`, `bun run build` pass.
2. On a fresh instance: create a user with profile fields, then `GET /api/collections/public_profiles/records` as a guest returns name/headline/bio/skills/links/location/timezone/openToCollaborate and **no** email, phone, or password fields.

## Limitations & follow-ups

- No developer directory or search yet (only direct links by id).
- The Message button is a placeholder until messaging ships.
- Avatar upload UI is still missing on the profile settings page.
