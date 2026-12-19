# Dev Plaza — Engineering Guidelines

## Core rule: don't reinvent the wheel

**If a well-maintained package or library exists for a feature, use it instead of writing custom code — unless a custom implementation is genuinely better for this project.**

Before building any non-trivial utility, UI primitive, state container, form handler, date formatter, table, chart, or HTTP wrapper:

1. Check what is already installed in `package.json` or available via **shadcn/ui** and **ReUI (`@reui`)**.
2. Prefer adding a proven library over hand-rolling complex logic (validation, focus traps, drag-and-drop, OTP inputs, data tables, debouncing, date math, rich editors, charting, etc.).
3. Write custom code only when:
   - it is tiny glue code or domain-specific business logic, or
   - existing packages are unmaintained, overly heavy, incompatible with TanStack Start / SSR, or fail a concrete requirement. Document the reason when choosing custom over a standard package.

## Frontend stack

| Concern | Standard choice | Notes |
| :--- | :--- | :--- |
| Framework & routing | TanStack Start + TanStack Router | Type-safe routes and URL search params |
| Styling | Tailwind CSS v4 | Configured via `@tailwindcss/vite` |
| UI components | **shadcn/ui** (`base-nova`) + **ReUI (`@reui`)** | Configured in `components.json`; add via `bunx shadcn@latest add ...` |
| Icons | `lucide-react` | Default shadcn icon library |
| Server state & caching | `@tanstack/react-query` | Per-request `QueryClient` via router context (`src/lib/query-client.ts`) |
| HTTP client | `axios` (`src/lib/api.ts`) + `pocketbase` SDK (`src/lib/pocketbase.ts`) | Use PocketBase SDK for standard collections/auth/realtime; Axios for custom endpoints & external APIs |
| Client UI state | `zustand` (`src/stores/`) | Keep server data in TanStack Query and URL state in TanStack Router |
| Forms & validation | `react-hook-form` + `@hookform/resolvers` + `zod` | Share Zod schemas between form UI and data validation |
| Toasts | `sonner` | Mounted once in `src/routes/__root.tsx` |
| Data tables | `@tanstack/react-table` | Seller dashboard & admin queues |
| Dates | `date-fns` | Formatting, expiry windows, relative timestamps |
| Debouncing | `use-debounce` | Search inputs and filter triggers |

Type checking uses `tsgo` (`@typescript/native-preview`) via `bun run typecheck`; keep `tsconfig.json` free of removed options like `baseUrl`.

## Documentation workflow

- Completed features are documented individually in `docs/features/<feature-slug>.md` and indexed in `docs/features/README.md`.
- Implementation status (**Currently in progress**, **Done**, **Pending**) is tracked in `docs/implementation/status.md`.
- When finishing a feature: add its feature doc, update `docs/features/README.md`, and move the item to **Done** in `docs/implementation/status.md`.

## Git workflow

- **Commit every completed feature.** Once a feature is implemented, verified, and documented, stage it and commit it.
- Use [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <subject>` (e.g. `feat(auth): add email and phone sign-up`), with `feat`, `fix`, `docs`, `chore`, `refactor`, `perf`, `test`, `build`, or `ci` types. Add `!` or a `BREAKING CHANGE:` footer for breaking changes.
- Keep commits feature-sized: do not batch unrelated features into one commit.
