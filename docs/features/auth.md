# Authentication & Tier 0 Verification

- **Status:** Done
- **Completed:** 2026-12-19
- **Scope:** Frontend, Backend

## Overview

Email/password authentication with PocketBase's built-in auth collection, plus email OTP verification and a custom phone OTP flow (Tier 0 Basic verification). Sessions are mirrored into a Zustand store, protected routes redirect guests to sign in, and auth emails point at frontend routes instead of the PocketBase admin UI.

## Key files

### Backend
- `backend/migrations/1766188800_phone_auth.go` — adds `phone` and `phoneVerified` to the `users` auth collection and creates the `phone_otps` collection (hashed code, expiry, attempts, linked user).
- `backend/migrations/1766188900_auth_email_templates.go` — points verification/reset emails at `{APP_URL}/verify-email?token=...` and `{APP_URL}/reset-password?token=...`.
- `backend/migrations/1766189000_phone_otps_timestamps.go` — adds `created`/`updated` to `phone_otps` for sorting and rate limiting.
- `backend/internal/api/phone.go` — OTP request/verify handlers, rate limiting, bcrypt hashing, phone normalization/masking.
- `backend/internal/sms/sms.go` — `Sender` interface with a console sender used when `SMS_PROVIDER` is unset (SMS is logged to the server output in development).
- `backend/main.go` — registers the phone routes.

### Frontend
- `src/stores/auth-store.ts` — Zustand mirror of the PocketBase auth session (`token`, `record`, `isValid`, `ready`).
- `src/lib/auth.ts` — `syncAuthFromPocketBase()`, `logout()`, and `isSafeRedirect()` (same-origin redirect guard).
- `src/lib/validations/auth.ts` — shared Zod schemas for login, register, forgot/reset password, phone, and OTP forms.
- `src/components/auth/auth-sync.tsx` — mounted in the root layout to keep auth state in sync.
- `src/components/auth/require-auth.tsx` — client-side guard that redirects guests to `/login?redirect=...`.
- `src/components/auth/user-menu.tsx` — avatar dropdown with account link and sign out.
- `src/components/auth/phone-verification-card.tsx` — phone OTP request/verify UI with resend cooldown and OTP input.
- `src/routes/_auth.tsx` + `_auth.login.tsx`, `_auth.register.tsx`, `_auth.forgot-password.tsx`, `_auth.reset-password.tsx`, `_auth.verify-email.tsx` — auth pages.
- `src/routes/_app.tsx` + `_app.dashboard.account.tsx` — protected layout and account settings page (inside the dashboard sidebar shell).

## Behavior & contracts

- **Register:** creates a `users` record (email, phone, password), signs in, and requests email verification.
- **Login:** `authWithPassword`; redirects back to `?redirect=` when it is a same-origin path.
- **Email verification:** `/verify-email?token=` calls `confirmVerification()` once and reports success/failure.
- **Password reset:** `/forgot-password` calls `requestPasswordReset()`; `/reset-password?token=` calls `confirmPasswordReset()`.
- **`POST /api/dev-plaza/phone/request-otp`** `{ phone }` → `{ otpId, phone (masked), expiresIn, resendWait, devCode? }`. Codes are 6 digits, valid for 10 minutes, bcrypt-hashed, max 5 per hour per phone, 60-second resend cooldown. `devCode` is only returned in development (console SMS sender or `OTP_DEV_MODE=true`).
- **`POST /api/dev-plaza/phone/verify-otp`** `{ otpId, code }` → `{ verified, phone, phoneVerified }`. Max 5 attempts. When the caller is authenticated, the phone is saved to the account and `phoneVerified` is set to `true`.
- **Tier 0** is reached when the account has a verified email and a verified phone.

## Verification

1. `bun run typecheck` and `bun run build` pass; `cd backend && go build ./...` passes.
2. Start the stack (`bun run dev:all`) and open `/register`, `/login`, `/forgot-password`, `/reset-password`, `/verify-email`, `/dashboard/account`.
3. `POST /api/dev-plaza/phone/request-otp` returns an `otpId`; the code appears in the backend console as `SMS (dev console)`.
4. Verifying the correct code succeeds; reusing it returns `400`; an immediate resend returns `429`.

## Limitations & follow-ups

- Auth session is client-side only (PocketBase is on a separate origin); SSR pages render logged-out until hydration.
- SMS delivery is console-only until an SMS provider is configured (`SMS_PROVIDER`).
- Phone numbers are not unique across accounts yet; expired `phone_otps` records are not pruned by a scheduled job.
- Email templates require the mailer to be configured; in development PocketBase logs emails to the console.
