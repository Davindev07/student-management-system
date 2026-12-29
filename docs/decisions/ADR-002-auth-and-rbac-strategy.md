# ADR-002: Server-Backed Opaque Sessions, Native scrypt & Deny-by-Default RBAC

- **Status:** Accepted (Phase 2 Implemented)
- **Date:** 2026-12-28

## Context
The platform requires authenticated, institution-scoped access control across six primary roles (Administrator, Principal / Director, HOD / Supervisor, Teacher / Faculty, Student, Parent / Guardian) on an Express + MongoDB + Vercel architecture.

## Decision
1. **Opaque server-backed sessions:** Generate 32-byte random tokens (`node:crypto.randomBytes`). Send the raw token **only** inside an `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS production) cookie (`scholia_session`). Persist **only** its SHA-256 hash (`tokenHash`) in MongoDB `sessions` with a TTL index on `expiresAt`.
2. **Password hashing:** Use built-in `node:crypto.scrypt` (`N=16384, r=8, p=1, keylen=64`, 16-byte random salt, `timingSafeEqual`).
3. **CSRF defense:** Validate `Origin` against explicit `FRONTEND_URL` on state-changing `/api/v1` calls **and** enforce constant-time `X-CSRF-Token` verification against the session's `csrfToken` inside `requireAuth`.
4. **Shared rate limiting:** Persist auth-endpoint rate limit buckets in MongoDB (`rate_limits` TTL collection) so serverless multi-instance deployments share state rather than relying on process memory.
5. **No public registration:** Accounts are provisioned strictly by administrators. First admin uses explicit loopback-only script `backend/scripts/bootstrap-admin.ts`. Password recovery uses admin-issued, single-use, 30-minute hashed tokens delivered privately (zero fake email delivery).
6. **Deny-by-default authorization:** Every `/api/v1` route checks authentication, active account status, institution scope, centralized `ROLE_PERMISSIONS`, and resource ownership (including consent-checked `guardian_links` for adult college students).

## Alternatives Considered
- **JWT in `localStorage`:** Rejected — vulnerable to XSS exfiltration and lacks instant revocation.
- **Native `argon2` npm addon:** Rejected for now — requires C++ compilation (`node-gyp`) that introduces portability failures on Windows and serverless builds; `scrypt` is memory-hard, built into Node.js, and adds zero supply-chain surface.
- **Dual cookie + JWT hybrid:** Rejected — unnecessary complexity violating the single-strategy principle.

## Consequences
- Instant session revocation works for logout, password change, password reset, deactivation, and role updates.
- Production Vercel deployment must route `/api/*` same-origin via rewrites (or matching site cookies with explicit `FRONTEND_URL` + `credentials: true`).
- Read-only / audit logging preserves compliance traceability without storing credentials or raw tokens.
