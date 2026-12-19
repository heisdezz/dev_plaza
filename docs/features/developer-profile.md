# Developer Profile

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Adds editable developer profile fields to the `users` auth collection and a settings page at `/dashboard/profile`: display name, headline, bio, skills, social links, location, timezone, typical response time, and an "open to collaborate" flag. The profile is the data source for the public developer/seller profile page and listing seller cards (built later).

## Key files

### Backend
- `backend/migrations/1766190000_developer_profile.go` — adds `headline`, `bio`, `skills` (JSON array), `links` (JSON object), `location`, `timezone`, `responseTime` and `openToCollaborate` to `users`.
- `backend/internal/api/phone.go` + `backend/main.go` — OTP development mode: when no SMS provider is configured (`SMS_PROVIDER` unset/`console`) or `OTP_DEV_MODE=true`, `request-otp` also returns `devCode` so verification can be completed without SMS delivery.

### Frontend
- `src/lib/validations/profile.ts` — Zod profile schema and response-time options.
- `src/routes/_app.dashboard.profile.tsx` — profile settings form (react-hook-form + zod, Base UI `Select`/`Switch` via `Controller`, timezone datalist from `Intl.supportedValuesOf('timeZone')`) inside the dashboard sidebar shell.
- `src/routes/_app.tsx`, `src/components/auth/user-menu.tsx` — navigation entries for the profile page.
- `src/components/auth/phone-verification-card.tsx` — shows the dev-mode OTP code when the API returns one.

## Behavior & contracts

- **Fields on `users`:** `name`, `headline`, `bio`, `skills` (`string[]`), `links` (`{ github, website, x, linkedin }`), `location`, `timezone`, `responseTime`, `openToCollaborate`.
- Saving updates the record via the PocketBase SDK and then calls `authRefresh()` so the session store reflects the new values.
- Empty optional values are stored as empty strings / empty arrays / empty link values.
- The `users` collection rules remain owner-only (`id = @request.auth.id`), so profile data is not yet publicly readable until the public profile page is built.
- **Dev OTP:** `POST /api/dev-plaza/phone/request-otp` includes `devCode` while the console SMS sender is active; the UI displays it under the OTP input. Once a real SMS provider is configured (or `OTP_DEV_MODE=false`) the field is omitted.

## Verification

1. `cd backend && go build ./...`, `bun run typecheck`, and `bun run build` pass.
2. On a fresh instance, sign up a user, PATCH their profile with all fields, and confirm they persist (`skills` as an array, `links` as an object).
3. `request-otp` returns `devCode` while `SMS_PROVIDER` is unset, and omits it with `OTP_DEV_MODE=false`.

## Limitations & follow-ups

- No public profile page yet; the next item exposes the profile to buyers (and needs a solution for hiding the private `phone` field if the users view rule becomes public).
- No avatar upload UI yet (the built-in `avatar` file field exists).
- Skills are free-text comma-separated; a tag/combobox input could replace it later.
