# Architecture

This project uses a single-repo layout with a **TanStack Start (React)** frontend and a **PocketBase Go framework** backend (extending `github.com/pocketbase/pocketbase` instead of shipping a prebuilt binary).

## Directory layout

```text
dev_plaza/
├── app.config.json          # Shared app metadata (frontend + backend)
├── AGENTS.md                # Engineering guidelines (stack choices, don't-reinvent-the-wheel rule)
├── components.json          # shadcn/ui + ReUI registry configuration
├── package.json             # Frontend scripts & dependencies
├── tsconfig.json
├── vite.config.ts
├── docs/                    # Project documentation
│   ├── features/            # One doc per completed feature
│   └── implementation/      # Done / in progress / pending tracker
├── backend/                 # PocketBase Go application
│   ├── go.mod
│   ├── main.go              # Entry point, routes, metadata sync
│   ├── internal/appconfig/  # Loader for ../app.config.json
│   ├── migrations/          # Go migrations (auto-registered)
│   └── pb_public/           # Optional static files
└── src/                     # TanStack Start React app
    ├── components/
    │   ├── ui/              # shadcn/ui components
    │   └── reui/            # ReUI components (@reui registry)
    ├── config/app.ts        # Typed wrapper over app.config.json
    ├── lib/
    │   ├── api.ts           # Axios client factory for custom/external APIs
    │   ├── pocketbase.ts    # PocketBase JS SDK client factory
    │   ├── query-client.ts  # TanStack Query client factory (per request)
    │   └── utils.ts         # cn() and shared helpers
    ├── stores/              # Zustand client-state stores
    ├── styles/app.css       # Tailwind CSS v4 entry + shadcn/ReUI theme tokens
    ├── router.tsx           # TanStack Router setup (provides QueryClient context)
    └── routes/
        ├── __root.tsx       # Root document, metadata, ThemeProvider, QueryClientProvider, Toaster
        └── index.tsx        # Starter page + backend health check
```

## Frontend libraries

Chosen per [`../AGENTS.md`](../AGENTS.md) (prefer an existing package over custom code):

| Concern | Library |
| :--- | :--- |
| UI components | shadcn/ui (`base-nova`) + ReUI (`@reui`) |
| Server state | `@tanstack/react-query` |
| HTTP | `axios` (custom endpoints) + `pocketbase` SDK |
| Client state | `zustand` |
| Forms & validation | `react-hook-form` + `zod` + `@hookform/resolvers` |
| Toasts | `sonner` |
| Data tables | `@tanstack/react-table` |
| Dates | `date-fns` |
| Debouncing | `use-debounce` |
| Type checking | `tsgo` (`@typescript/native-preview`) |

## PocketBase integration

- **Backend (`backend/main.go`):**
  - Uses `pocketbase.New()` directly as a Go library.
  - Registers `migratecmd` with automigrations enabled when launched with `go run`.
  - Reads `app.config.json` and exposes it on `GET /api/app-info`.
  - Syncs default `Meta.AppName` and `Meta.AppURL` from `app.config.json` on first run.
  - Ignores `backend/pb_data/` and compiled binaries via `.gitignore`.
  - Note: PocketBase v0.40.6 is pinned from `github.com/pocketbase/pocketbase`; future PocketBase releases after v0.40.6 are hosted at `ganigeorgiev.com/pocketbase/pocketbase`.
- **Frontend (`src/lib/pocketbase.ts`):**
  - `createPocketBaseClient()` creates a fresh `PocketBase` instance per call — use this on the server / SSR so auth state never leaks between requests.
  - `getPocketBaseClient()` returns a shared browser singleton for client-side components.
