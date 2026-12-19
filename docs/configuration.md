# Configuration

## Shared app config (`app.config.json`)

Basic application details live in a single JSON file at the root of the project: [`../app.config.json`](../app.config.json).

Both the TanStack Start frontend (`src/config/app.ts`) and the PocketBase Go backend (`backend/internal/appconfig`) read from this file, so renaming or rebranding the app only requires updating one place.

### Fields

| Field | Purpose |
| :--- | :--- |
| `name` | Full display name (used in `<title>`, headings, and PocketBase `Meta.AppName`) |
| `shortName` | Compact name for tight UI spots or manifests |
| `tagline` | Short one-line value proposition |
| `description` | Default meta description and overview copy |
| `version` | App version string |
| `url` | Public frontend base URL (also synced to PocketBase `Meta.AppURL` if unset/default) |
| `apiUrl` | Default PocketBase URL when `VITE_PB_URL` is not set |
| `locale` | HTML `lang` / locale identifier (e.g. `en-NG`) |
| `currency` | Default currency code (e.g. `NGN`) |
| `supportEmail` | Public support contact email |
| `links.github` | GitHub URL |
| `links.x` | X/Twitter URL |
| `links.docs` | Documentation path or URL |
| `legal.companyName` | Copyright / legal entity name |
| `legal.termsUrl` | Terms of service route or URL |
| `legal.privacyUrl` | Privacy policy route or URL |

> After changing `app.config.json`, restart the Go backend (and reload the Vite dev server if needed) to pick up the updates. If PocketBase's `Meta.AppName` or `Meta.AppURL` was already customized in the Admin UI, the backend preserves the Admin UI value.

## Environment variables

| Variable | Scope | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_PB_URL` | Frontend | `app.config.json` `apiUrl` | PocketBase base URL exposed to the browser |
| `APP_CONFIG_PATH` | Backend | `../app.config.json` | Optional path override for `app.config.json` |
