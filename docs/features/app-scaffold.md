# App Scaffold & Shared Config

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend, Shared Configuration

## Overview

Sets up the initial full-stack repository structure combining **TanStack Start (React)** and the **PocketBase Go framework** (no prebuilt binary committed), with a single shared `app.config.json` read by both services and a starter homepage that checks PocketBase health.

## Key files

- `app.config.json` — single source of truth for app metadata (`name`, `shortName`, `tagline`, `description`, `version`, `url`, `apiUrl`, `locale`, `currency`, `supportEmail`, `links`, `legal`).
- `src/config/app.ts` — typed frontend wrapper over `app.config.json` and `getPocketBaseUrl()` helper (honoring `VITE_PB_URL` with fallback to `app.config.json` `apiUrl`).
- `src/lib/pocketbase.ts` — `createPocketBaseClient()` for SSR/per-request isolation and `getPocketBaseClient()` browser singleton.
- `src/routes/__root.tsx` — root HTML document injecting `<html lang>`, title, meta description, and Tailwind CSS v4 stylesheet from `appConfig`.
- `src/routes/index.tsx` — starter landing page displaying app metadata and an interactive **Check health** control calling `pb.health.check()`.
- `backend/main.go` — PocketBase Go entry point: registers `migratecmd` (automigrate enabled under `go run`), seeds `Meta.AppName` and `Meta.AppURL` when still at defaults, exposes `GET /api/app-info`, and serves optional static assets from `./pb_public`.
- `backend/internal/appconfig/appconfig.go` — Go loader for `app.config.json` (checks `APP_CONFIG_PATH`, `../app.config.json`, then `app.config.json`).
- `backend/migrations/doc.go` — Go migrations package placeholder imported for side effects by `backend/main.go`.
- `package.json` — scripts for dev, build, preview, typecheck, and PocketBase Go commands (`pb:dev`, `pb:build`, `pb:tidy`, `pb:migrate`).

## Behavior & contracts

- **`GET /api/app-info`** — returns the parsed `app.config.json` JSON object (`200 OK`).
- **PocketBase metadata sync** — on server start, updates `settings.Meta.AppName` if empty or `"Acme"`, and `settings.Meta.AppURL` if empty or `"http://127.0.0.1:8090"`. Custom Admin UI values are preserved.
- **Health check UI** — button on `/` invokes `pb.health.check()` against the resolved PocketBase URL and displays `idle`, `checking`, `ok`, or `error` states.

## Verification

1. Start the backend with `bun run pb:dev` and confirm `GET http://127.0.0.1:8090/api/app-info` returns the fields from `app.config.json`.
2. Start the frontend with `bun run dev` and open `http://localhost:3000`.
3. Click **Check health** and confirm a green success message appears.
4. Run `bun run typecheck` and `bun run build`.

## Limitations & follow-ups

- No product collections or migrations exist yet beyond the empty `backend/migrations/` package.
- Auth, user profiles, listings, search, messaging, verification, monetization, and admin features are all pending — see [`../implementation/status.md`](../implementation/status.md).
- Legal routes referenced in `app.config.json` (`/terms`, `/privacy`) are not yet created.
