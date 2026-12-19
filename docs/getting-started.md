# Getting Started

## Prerequisites

- [Bun](https://bun.sh) (1.2+ recommended)
- [Go](https://go.dev) (1.23+ recommended; `backend/go.mod` targets Go 1.27)

No prebuilt PocketBase binary is required or committed to the repository.

## 1. Environment variables

Copy the example environment file:

```bash
cp .env.example .env
```

Adjust `VITE_PB_URL` if your PocketBase server runs on a different host or port.

## 2. Install frontend dependencies

```bash
bun install
```

## 3. Fetch Go backend dependencies

```bash
bun run pb:tidy
```

## 4. Run in development

Run both services with one command:

```bash
bun run dev:all
```

This starts the PocketBase Go backend (`http://127.0.0.1:8090`) and the TanStack Start frontend (`http://localhost:3000`) together with prefixed, colour-coded logs. Stop everything with `Ctrl+C`.

Or run them in separate terminals inside `dev_plaza/`:

**Terminal 1 — PocketBase Go backend**

```bash
bun run pb:dev
```

This runs PocketBase via `go run . serve` on `http://127.0.0.1:8090` (Admin UI at `http://127.0.0.1:8090/_/`).

**Terminal 2 — TanStack Start frontend**

```bash
bun run dev
```

This starts the Vite dev server on `http://localhost:3000`.

## Adding UI components

UI primitives come from **shadcn/ui** and **ReUI** instead of being written by hand. Both registries are configured in [`../components.json`](../components.json):

```bash
# shadcn/ui component
bunx shadcn@latest add button

# ReUI component (installed from the @reui registry)
bunx shadcn@latest add @reui/badge
```

Installed components land in `src/components/ui/` (shadcn) and `src/components/reui/` (ReUI) and are committed as source.

## Useful scripts

| Command | Description |
| :--- | :--- |
| `bun run dev:all` | Run backend and frontend together (concurrently) |
| `bun run dev` | Start TanStack Start dev server |
| `bun run build` | Build frontend for production |
| `bun run preview` | Preview built frontend |
| `bun run typecheck` | Run TypeScript type checks with `tsgo` (native TypeScript compiler) |
| `bun run pb:dev` | Run PocketBase Go backend (`go run . serve`) |
| `bun run pb:tidy` | Run `go mod tidy` in `backend/` |
| `bun run pb:migrate` | Run PocketBase migrate commands |
| `bun run pb:build` | Compile Go backend binary (`backend/dev-plaza-server`, gitignored) |
