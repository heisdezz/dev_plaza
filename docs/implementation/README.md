# Implementation Tracking

This folder tracks the build status of **Dev Plaza** against [`../../PRODUCT.md`](../../PRODUCT.md): what is **done**, what is **currently in progress**, and what is **pending**.

## Files

- [status.md](./status.md) — single-source-of-truth tracker for Done, In Progress, Pending (MVP and Later), and MVP release criteria.
- [admin-dashboard.md](./admin-dashboard.md) — implementation plan & security hardening spec for upgrading the MVP `/admin` console into a full nested Admin Dashboard (`/admin/*`).

## Status definitions

| Status | Meaning |
| :--- | :--- |
| **In Progress** | Actively being built right now; not yet ready for use or verified. |
| **Done** | Implemented, verified, and documented with a feature doc in [`../features/`](../features/README.md). |
| **Pending** | Planned in `PRODUCT.md` and not yet started. |

## Update workflow

1. When starting work on an item, move it from **Pending** to **In Progress** in `status.md`.
2. When the item is finished and verified, write its feature doc in `docs/features/<feature-slug>.md` and register it in `docs/features/README.md`.
3. Move the item to **Done** in `status.md` with a link to its feature doc and update the **Last updated** date.
