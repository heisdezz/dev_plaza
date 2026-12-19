# UI Stack & Frontend Libraries

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend

## Overview

Establishes the standard frontend stack for Dev Plaza on top of the base scaffold: **shadcn/ui** + **ReUI** for UI components, **TanStack Query** for server state, **axios** for HTTP, **zustand** for client state, **react-hook-form + zod** for forms, and supporting libraries (sonner, TanStack Table, date-fns, use-debounce). The rule "don't reinvent the wheel" is documented in [`AGENTS.md`](../../AGENTS.md).

## Key files

- `components.json` — shadcn config (`base-nova`, Base UI, Tailwind v4, `@/components` aliases) plus the `@reui` registry namespace (`https://reui.io/r/{style}/{name}.json`).
- `src/lib/utils.ts` — `cn()` helper re-exported from the `cn` package.
- `src/lib/api.ts` — Axios client factory (`createApiClient`) and shared `api` instance; attaches the PocketBase auth token on the client.
- `src/lib/query-client.ts` — `createQueryClient()` with default stale time, retry, and refetch behavior.
- `src/router.tsx` — creates a per-app `QueryClient`, passes it through router context, enables `defaultPreload: 'intent'`.
- `src/routes/__root.tsx` — wraps the app in `ThemeProvider` (next-themes), `QueryClientProvider`, and mounts the `sonner` `Toaster`.
- `src/routes/index.tsx` — starter page rebuilt with shadcn `Button`/`Card`, ReUI `Badge`, and a TanStack Query mutation for the backend health check with toast feedback.
- `src/stores/ui-store.ts` — example Zustand store for ephemeral client UI state.
- `tsconfig.json` — removed deprecated `baseUrl` so `tsgo` (TypeScript 7) can resolve `paths`.

## Installed packages

| Concern | Package |
| :--- | :--- |
| UI components | shadcn/ui CLI (`shadcn`), `@base-ui/react`, `class-variance-authority`, `cn`, `lucide-react`, `tw-animate-css` |
| Server state | `@tanstack/react-query` (+ devtools in dev) |
| HTTP | `axios` |
| Client state | `zustand` |
| Forms & validation | `react-hook-form`, `@hookform/resolvers`, `zod` |
| Toasts | `sonner` |
| Data tables | `@tanstack/react-table` |
| Dates | `date-fns` |
| Debouncing | `use-debounce` |
| Theme | `next-themes` |
| Type checking | `@typescript/native-preview` (`tsgo`) |

## Verification

1. `bun run typecheck` passes (`tsgo --noEmit`).
2. `bun run build` succeeds.
3. `bun run dev` renders the starter page with shadcn cards, a ReUI badge, and a working health-check button with toast feedback.

## Limitations & follow-ups

- Only starter components are installed (`button`, `card`, `sonner`, `@reui/badge`); add more on demand with `bunx shadcn@latest add ...`.
- TanStack Query Devtools is installed but not mounted yet.
- No route loaders use `queryClient.ensureQueryData` yet.
