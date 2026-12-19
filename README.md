# Dev Plaza

Full-stack scaffold built with **TanStack Start (React)** and **PocketBase** (Go framework, no prebuilt binary committed).

## Quick start

```bash
cp .env.example .env
bun install
bun run pb:tidy
```

Run both services together with `bun run dev:all`, or in separate terminals:

```bash
# Terminal 1 — PocketBase Go backend (http://127.0.0.1:8090)
bun run pb:dev

# Terminal 2 — TanStack Start frontend (http://localhost:3000)
bun run dev
```

## App configuration

Edit [`app.config.json`](./app.config.json) to update the app name, tagline, description, version, URLs, locale, currency, and legal details. Both the frontend and the Go backend read from it.

## Documentation

See [`/docs`](./docs/README.md) for setup, architecture, and configuration guides, and [`PRODUCT.md`](./PRODUCT.md) for product requirements.
