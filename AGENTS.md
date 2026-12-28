# AGENTS.md — Repository Guardrails & Engineering Rules

These rules apply permanently to every AI agent and contributor working in this repository.

## 1. Non-Negotiable Security Restrictions

- **NEVER** open, read, inspect, print, copy, search, or disclose `atlas-credentials.env` or secret values from any `.env` file.
- **Exclude** all `.env` and credential files from repository-wide content searches.
- **NEVER** connect directly to the production MongoDB Atlas database or execute production queries, migrations, or seed scripts.
- **NEVER** delete or modify production student records or production environment variables.
- **NEVER** deploy changes to production (`https://student-management-system-hmt8.vercel.app/`), push to `main`, force-push, or rewrite Git history without explicit owner approval.
- Use synthetic data, mocks, and isolated local resources for all development and testing.
- Never paste, commit, or log credentials, API keys, tokens, or connection strings.

## 2. Project Scope & Five-Phase Boundary

This MERN Student Management System is being upgraded into a modular Academic Management and Operations Platform supporting both **schools** and **colleges** and **six v1 roles** (Administrator, Principal / Director, HOD / Supervisor / Academic Coordinator, Teacher / Faculty, Student, Parent / Guardian).

- **Phase 1 (Current):** Foundation, architecture, design system, public landing page, preserved student CRUD, docs, and verification.
- **Phase 2:** Authentication, session management, RBAC, institution setup, resource ownership enforcement.
- **Phase 3:** Core academic structures (school & college hierarchies), attendance, timetable, notices.
- **Phase 4:** Assessments, exams, assignments, Parent/Guardian portal, notifications & reporting.
- **Phase 5:** Security hardening, performance tuning, full QA, owner-approved production rollout.

Do **not** prematurely implement later-phase features or claim preview UI represents working authorization.

## 3. Production Preservation Rule

The legacy root files `backend/server.js`, `backend/models/Student.js`, `backend/routes/students.js`, and `backend/vercel.json` currently power the live Vercel deployment. Keep them intact and compatible during incremental TypeScript migration until owner-approved cutover in Phase 5.

## 4. Technical Architecture Constraints

- Stack: MERN modular monolith (**React 18 + Vite + TypeScript + Tailwind CSS + Lucide + Motion + TanStack Query + React Hook Form + Zod**, **Node.js + Express + TypeScript + MongoDB + Mongoose**).
- No Next.js, no microservices, no paid APIs/services, no unnecessary AI features.
- Deny-by-default authorization architecture (OWASP-aligned) for all Phase 2+ endpoints.
- All user inputs validated with Zod on both client and server; no raw `req.body` mass assignment.
- Structured, redacted logging only — never log passwords, tokens, cookies, URIs, or PII.

## 5. Design System & Accessibility Standards

- Aesthetic: Warm editorial identity (**Scholia** — provisional name pending owner approval).
- Core palette tokens live in `frontend/src/styles/tokens.css` (Warm ivory `#F7F2E8`, Soft parchment `#EFE4D1`, Sand `#E5D3B3`, Bronze `#B99B70`, Deep charcoal `#29241D`, Forest green `#344A3D`, Terracotta `#984E3C`).
- Operational dashboards share the brand palette while prioritizing readability, density, and task speed over marketing decoration.
- Target **WCAG 2.2 AA** contrast (4.5:1 body, 3:1 large/UI), semantic HTML, keyboard navigation, visible `:focus-visible` outlines, and `prefers-reduced-motion` support.
- Avoid emoji UI icons, generic purple/blue AI gradients, fake testimonials, fake statistics, or misleading preview claims.
- Use **Modern Web Guidance** patterns (`<dialog>`, `<meta name="color-scheme">`, CSS scroll-driven animations with `@supports` guard, `prefers-reduced-motion`).

## 6. Verification Before Claiming Done

Run applicable checks in both `frontend/` and `backend/` after code changes:

- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`

Verify UI changes in a real browser across mobile (`320–430px`), tablet (`768px`), and desktop (`1024–1920px`) viewports. Report actual outputs, never assumptions.
