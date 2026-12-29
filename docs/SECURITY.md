# Scholia Academic OS — Security Architecture & Validation

## 1. Non-Negotiable Production & Credential Policy

- Never inspect, commit, disclose, or copy `atlas-credentials.env` or any `.env` secret values.
- Never connect development/test processes to production MongoDB Atlas.
- Production secrets (`MONGODB_URI`, `MFA_ENCRYPTION_KEY`, `FRONTEND_URL`) are entered privately by the repository owner via the Vercel Dashboard.
- Historical secret exposure reported in Phase 1 remains an owner action item requiring manual MongoDB Atlas credential rotation prior to production cutover.

## 2. Authentication & Session Model

- **Password hashing (`backend/src/utilities/crypto.ts`):** Native Node.js `crypto.scrypt` with OWASP Password Storage Cheat Sheet parameters: **`N=65536, r=8, p=2, keylen=64, maxmem=268435456`** (benchmarked ~843 ms, 32 MB RSS on Node v24.7.0). Backward-compatible verification transparently upgrades legacy `N=16384` and `p=1` hashes on successful login.
- **Sessions:** Cryptographically random 256-bit opaque session tokens stored strictly as SHA-256 hashes in MongoDB (`SessionModel`), delivered via `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies. Server checks `expiresAt` and `revokedAt` independently of MongoDB TTL cleanup.
- **No-cache protection:** Every `/api/v1/*` response carries `Cache-Control: no-store` and `Pragma: no-cache`.
- **CSRF & Origin protection:** Constant-time `X-CSRF-Token` validation and `Origin` header matching against `FRONTEND_URL` on state-changing requests.
- **Rate limiting:** Shared MongoDB-backed limiter (`RateLimitBucketModel`) for distributed serverless safety across instances; `trust proxy` enabled in production (`app.set("trust proxy", 1)`).
- **Enumeration resistance:** Uniform `401 INVALID_CREDENTIALS` responses using a precomputed dummy `scrypt` verification for unknown emails.
- **Account recovery:** Administrator-assisted single-use SHA-256 hashed reset tokens (`PasswordResetTokenModel`, atomic claim via `findOneAndUpdate`). Email delivery is intentionally disabled.
- **Session revocation:** Changing or resetting a password, or rotating/disabling MFA, revokes other active sessions automatically.

## 3. Multi-Factor Authentication (TOTP)

- **Standard:** Dependency-free RFC 6238 (`HMAC-SHA1`, 6 digits, 30-second step, `±1` step drift) in `backend/src/utilities/totp.ts`.
- **Encryption at rest:** Authenticator secrets are encrypted using **AES-256-GCM** (`aes256gcm$<iv>$<tag>$<ciphertext>`) keyed solely from `MFA_ENCRYPTION_KEY`. Production startup fails closed if missing.
- **Atomic replay prevention:** `lastUsedStep` updated conditionally via `findOneAndUpdate` so no 6-digit code can be accepted twice.
- **Atomic recovery codes:** 8 × 64-bit (`XXXX-XXXX-XXXX-XXXX`) single-use codes stored as SHA-256 hashes; consumed atomically via `$pull` verifying `modifiedCount === 1`.
- **Local QR rendering:** Rendered entirely in the browser via MIT-licensed `qrcode`; secrets are never sent to external QR image services.
- **Mandatory administrator policy:** `REQUIRE_ADMIN_MFA` defaults to `"true"` in production. Unenrolled admins receive a restricted session allowing only `/auth/me`, `/auth/logout`, `/auth/mfa/status`, `/auth/mfa/setup`, and `/auth/mfa/confirm` (`403 MFA_ENROLLMENT_REQUIRED` everywhere else), and `/auth/mfa/disable` is blocked (`403 MFA_MANDATORY`).

## 4. Authorization & Data Protection

- **Deny-by-default RBAC:** Every `/api/v1` router enforces `requireAuth` and explicit permission/scope checks derived solely from the server-side session (`req.auth.institutionId`).
- **Role scoping:**
  - `administrator`: institution management, users, roles, audit logs.
  - `principal`: read-only institution-level oversight and summary reports.
  - `hod`: scoped to assigned departments/cohorts only (including marks approval/publication/correction).
  - `teacher`: scoped to active `TeachingAssignment` group+subject pairs.
  - `student`: strictly own profile (`scope.studentIds`), cohort schedule/assignments, and **`status: "published"`** assessments only.
  - `parent`: strictly active `guardian_links` requiring `consentStatus === "granted"` for adult college students when `requireAdultGuardianConsent` is enabled. Immediate access loss on revocation; React Query cache cleared immediately on child switch.
- **Uniform `404` on single-record unauthorized lookups** to prevent object ID enumeration.
- **CSV Formula-Injection Defense (CWE-1236):** `neutralizeCsvCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` with `'`, sets `X-Content-Type-Options: nosniff`.
- **Audit Logging:** Append-only `AuditLogModel` records actor, action, resource, outcome, and timestamp — never passwords, raw tokens, MFA secrets, or recovery codes.

## 5. Legacy Production Bypass Closure

- Legacy `backend/server.js` contained unauthenticated `/api/students` routes.
- New serverless entrypoint `backend/src/serverless.ts` sets **`enableLegacyRoutes: false` unconditionally**, guaranteeing zero unauthenticated student CRUD routes exist after Phase 5 cutover.
- Never roll back a failed Phase 5 cutover to an unauthenticated backend; use a fail-closed maintenance response instead.

## 6. Dependency Hygiene

- Runtime (`npm audit --omit=dev`): **0 vulnerabilities** on both `backend` (`mongoose@9.13.7`, `express@4.22.3`, `qs@6.16.3`) and `frontend` (`react-router-dom@7.18.8`).
- Remaining `npm audit` items exist strictly inside dev/test tooling (`vitest`, `tinypool`, `vite`, `nodemon`) and are not shipped in production runtime bundles. Keep dev servers bound to `127.0.0.1` only.
