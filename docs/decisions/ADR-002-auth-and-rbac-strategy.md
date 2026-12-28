# ADR-002: Proposed Phase 2 Authentication & Authorization Strategy

- **Status:** Proposed (to be finalized in Phase 2)
- **Date:** 2026-12-28

## Context
The platform must serve six roles including Parent / Guardian with strict isolation between families and students. Current production `/api/students` has no authentication.

## Decision (Proposed)
- **Session model:** Short-lived access token paired with rotating **HttpOnly, Secure, SameSite=Lax** refresh cookie (or server-backed opaque sessions if same-site API proxying is configured), avoiding `localStorage` bearer tokens.
- **Password hashing:** Argon2id (or bcrypt cost ≥ 12 if native binary constraints arise on serverless).
- **Authorization:** OWASP deny-by-default middleware checking `(institutionId, role, permission, ownership)` on every protected handler. Parent endpoints verify active membership in `guardian_links`.

## Alternatives Considered
- **JWT stored in `localStorage`:** Rejected — vulnerable to XSS exfiltration.
- **Frontend-only role hiding:** Rejected — never a security boundary.

## Consequences
- Cross-origin cookie setup on Vercel requires explicit `FRONTEND_URL` allowlisting (`credentials: true`) or API rewrite proxying.
- Automated RBAC matrix tests become mandatory in Phase 2 CI.
