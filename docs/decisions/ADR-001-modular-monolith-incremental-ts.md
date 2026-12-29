# ADR-001: Modular Monolith with Incremental TypeScript Migration

- **Status:** Accepted
- **Date:** 2026-12-28

## Context
The repository is a compact MERN app deployed on Vercel (`backend/server.js` + `frontend/`). We need scalable foundations for school and college hierarchies, six user roles, and strong testability without disrupting live production or incurring hosting costs.

## Decision
Keep a **MERN modular monolith** and adopt **TypeScript incrementally**:
- Add `backend/src/` (strict TS, modular Express factory, Zod schemas, repository interfaces) alongside untouched legacy `backend/server.js` until Phase 5 cutover.
- Migrate `frontend/src/` to strict TypeScript with `allowJs: true` enabled during transition and Tailwind CSS v4 semantic tokens.

## Alternatives Considered
- **Microservices:** Rejected — adds distributed complexity, latency, and hosting cost with zero benefit at single-institution scale.
- **Rewrite in Next.js:** Rejected — explicit project constraint preserves MERN/Vite and existing Vercel deployment simplicity.
- **Big-bang replacement of `backend/server.js`:** Rejected — risks breaking the live production deployment before Phase 2 authentication exists.

## Consequences
- Zero risk to live production during Phases 1–4.
- Backend API logic is 100% unit/integration-testable via dependency-injected repositories with no live DB connection.
- Owner must approve final cutover from `server.js` to compiled `dist/server.js` in Phase 5.
