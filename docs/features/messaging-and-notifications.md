# Messaging & Notifications

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Adds in-app buyer–seller and peer-to-peer messaging tied to a listing or developer profile (text & links only, no file attachments in MVP), rate limiting for new accounts, thread blocking/reporting, and an in-app notification center.

## Key files

- `backend/migrations/1766210000_mvp_collections.go` — `threads`, `messages`, and `notifications` collections with participant/owner-scoped rules.
- `backend/internal/api/messaging.go` — `POST /api/dev-plaza/threads/start` (reuses existing thread for same pair+listing; rate-limits accounts under 24h old to 10 messages/hour), `POST /api/dev-plaza/threads/{id}/messages`, `POST /api/dev-plaza/threads/{id}/block`, `POST /api/dev-plaza/notifications/read-all`.
- `src/components/messages/message-dialog.tsx` — modal to start a thread from any listing detail page or public developer profile.
- `src/routes/_app.dashboard.messages.tsx` — split-pane inbox inside the dashboard shell with polling, block/unblock, and thread reporting.
- `src/routes/_app.dashboard.notifications.tsx` — notifications feed with per-item mark-read, delete, and mark-all-read actions.

## Verification

End-to-end smoke test verified thread creation, message reply, recipient notification creation, and `notifications/read-all`.
