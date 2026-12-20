# Extracted Skills

Reusable engineering skills extracted from this repository's [`docs/`](../docs/README.md) and core implementation patterns.

## PocketBase + React (framework-specific)

| Skill | Focus |
| :--- | :--- |
| [pocketbase-react](./pocketbase-react/SKILL.md) | Integrating PocketBase with React (TanStack Start/Router, TanStack Query, Axios, Zustand, React Hook Form + Zod, shadcn/ui + ReUI, TanStack Table, `tsgo`). |

## Framework-agnostic skills

| Skill | Focus |
| :--- | :--- |
| [pocketbase-go-scaffold](./pocketbase-go-scaffold/SKILL.md) | Extending PocketBase as a Go library (no prebuilt binary), automigrations, shared `app.config.json`, metadata/SMTP sync, and dev scripts. |
| [pocketbase-security-hardening](./pocketbase-security-hardening/SKILL.md) | Field-level write protection via `*Request` hooks, admin/superuser RBAC, strict validation, protected file streaming, and safe JSON/SQL handling. |
| [pocketbase-public-views](./pocketbase-public-views/SKILL.md) | Exposing privacy-safe read-only profiles and public data using PocketBase SQL view collections while keeping base auth collections owner-only. |
| [pocketbase-auth-otp](./pocketbase-auth-otp/SKILL.md) | Routing PocketBase auth emails to frontend URLs and implementing rate-limited, bcrypt-hashed phone OTP verification with a console dev fallback. |
| [pocketbase-admin-audit-pagination](./pocketbase-admin-audit-pagination/SKILL.md) | Immutable audit logging, standardized pagination/filter/sort API contracts, N+1-free batch record loading, and composite indexes. |
| [marketplace-trust-and-moderation](./marketplace-trust-and-moderation/SKILL.md) | Two-level verification tiers/badges, listing lifecycle & automated checks, off-platform payment interstitials, messaging guardrails, plans/boosts/forfeiture, and moderation UX. |
| [feature-doc-and-status-workflow](./feature-doc-and-status-workflow/SKILL.md) | Lightweight per-feature documentation, implementation status tracking, and feature-sized Conventional Commits. |

## Conventions

Each skill lives in `skills/<skill-name>/SKILL.md` with YAML frontmatter (`name` and `description`) following the standard Agent Skills layout. Copy any individual folder into an agent's skills directory (for example `.claude/skills/` or `.opencode/skills/`) to reuse it in another project.
