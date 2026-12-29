# Scholia — Academic OS

> **The operating system for modern education.**

Scholia upgrades a traditional MERN Student Management System into a calm, security-hardened, modular **Academic OS** supporting both **schools** and **colleges**, six backend-enforced user roles, daily academic operations, real-data analytics, formula-safe reports, and an isolated zero-network public demonstration.

---

## Core Capabilities

- **Configurable Academic Hierarchies**
  - **School:** `Institution → Academic Year → Standard/Class → Section → Subject`
  - **College:** `Institution → Department → Programme → Academic Year → Semester → Batch → Subject`
- **Six Role-Specific Dashboards & Enforced Permissions**
  - **Administrator:** operations command center, users & roles, institution configuration, setup checklist, audit logs.
  - **Principal / Director:** leadership briefing, attendance sparkline trend, published-only performance comparisons, support indicators.
  - **HOD / Supervisor:** scoped department queues, pending marks approvals & publication, leave reviews, follow-up alerts.
  - **Teacher / Faculty:** daily teaching desk, timetable slots, pending registers, spreadsheet-style marks entry, assignments & submissions.
  - **Student:** personal academic ledger, subject-wise attendance, published results only, deadlines, notices, leave requests.
  - **Parent / Guardian:** consent-gated multi-child portal with immediate cache purging when switching linked children.
- **Core Academic Operations**
  - Attendance registers (daily/period & lecture/batch) with approved-leave flags, duplicate prevention, and auditable corrections.
  - Conflict-aware timetable scheduling (faculty, group, and room overlap detection).
  - Examinations & marks workflow (`draft → submitted → returned | approved → published`) with keyboard-navigable spreadsheet entry, paste support, real student names/roll numbers, and audited post-publish corrections.
  - Assignments (text & validated `http`/`https` link submissions) and review feedback.
  - Digital leave management with workflow transitions.
  - Audience-scoped institutional notices (draft/publish/expire/archive + read tracking).
  - Unified academic calendar with built-in **RFC 5545 `.ics`** export.
  - Permission-aware `Ctrl+K` global search and consolidated Student Workspace view.
  - **7 Role-Scoped Academic Reports** with print/PDF layout and **CWE-1236 formula-safe CSV export**.
- **Isolated Interactive Public Demo (`/demo`)**
  - Explore School and College scenarios across all six roles entirely in browser-local memory (**zero API calls**, zero accounts required, fictional data only, working Reset button).
- **₹0-First Architecture**
  - Zero paid external APIs: in-app notifications, admin-assisted one-time password recovery tokens, text/link assignment submissions, local browser QR MFA rendering (`qrcode`), custom accessible SVG charts, and built-in `.ics` exports.

---

## Technology Stack

- **Frontend:** React 18, Vite 5, TypeScript, React Router 7, Tailwind CSS 4, TanStack Query 5, React Hook Form + Zod 4, Motion, Lucide Icons, `qrcode`.
- **Backend:** Node.js, Express 4, TypeScript, Mongoose 9, MongoDB, Zod 4, Helmet, `express-rate-limit` + shared MongoDB rate-limit store.
- **Testing & QA:** Vitest, Supertest, Playwright, `axe-core`, Lighthouse, ESLint, Prettier.

---

## Project Structure

```text
sms/
├── .agents/skills/          # Project-owned reusable engineering & release skills
├── docs/                    # Architecture, API, Database, Design, Security, Deployment, Phase 1–5 reports
├── e2e/                     # Playwright + axe-core + Lighthouse verification scripts
├── frontend/                # React + Vite + TypeScript client (code-split)
└── backend/                 # Modular TypeScript Express API (/api/v1) + legacy migration dry-run script
    ├── src/
    │   ├── config/          # Validated env schema, DB deduplication, RBAC matrix
    │   ├── middleware/      # Session auth, CSRF/Origin checks, MFA policy gate, validation
    │   ├── modules/         # auth, institutions, users, academics, profiles, guardians, audit, operations, analytics
    │   ├── utilities/       # OWASP scrypt, AES-256-GCM, RFC 6238 TOTP, errors, logger
    │   ├── app.ts           # Express app factory
    │   ├── server.ts        # Local development server entry
    │   └── serverless.ts    # Vercel serverless entry (legacy unauthenticated routes disabled)
    └── scripts/             # Dry-run-by-default legacy student migration script
```

---

## Local Development Setup

> **Security note:** Never store real credentials in Git or share `.env` files. Local tests connect strictly to loopback MongoDB (`127.0.0.1`).

### 1. Backend (`/api/v1`)

```bash
cd backend
cp .env.example .env    # Use local loopback MongoDB URI only
npm install
npm run dev:ts          # Runs TypeScript API on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env    # Defaults to same-origin /api/v1
npm install
npm run dev             # Runs Vite dev server on http://localhost:5173
```

---

## Testing & Verification Commands

```bash
# Backend (requires isolated loopback MongoDB for integration suites)
cd backend
npm run typecheck
npm run lint
npm run test -- --no-file-parallelism
npm run build

# Frontend
cd frontend
npm run typecheck
npm run lint
npm run test
npm run build
```

---

## Security & Privacy Highlights

- **Password hashing:** OWASP-recommended `scrypt(N=65536, r=8, p=2, keylen=64)` with transparent login rehashing of legacy hashes.
- **Sessions & CSRF:** Server-backed opaque `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies with SHA-256 hashed tokens in MongoDB, constant-time `X-CSRF-Token`, Origin validation, and `Cache-Control: no-store` on `/api/v1/*`.
- **TOTP MFA:** RFC 6238 authenticator secrets encrypted at rest with **AES-256-GCM**, atomic replay protection (`lastUsedStep`), atomic **64-bit** single-use recovery codes, local QR generation, and mandatory administrator MFA policy in production (`REQUIRE_ADMIN_MFA`).
- **Authorization:** Deny-by-default RBAC, server-derived `institutionId` scoping, teacher assignment checks, HOD department scoping, student/parent published-only result filtering, and adult-student guardian consent gating.
- **Exports & Demo Isolation:** CWE-1236 formula-injection neutralization on all CSV exports; zero network requests from `/demo`.

See [`docs/SECURITY.md`](./docs/SECURITY.md), [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md), and [`docs/FINAL-PROJECT-REPORT.md`](./docs/FINAL-PROJECT-REPORT.md) for full details.

---

## Known Limitations

- No external email API or file-upload bucket by design (₹0-first policy).
- Development-only tooling advisories (`vitest`/`tinypool`/`vite`/`nodemon`) exist outside production runtime (**0 runtime vulnerabilities** in `npm audit --omit=dev`).
- Legacy production cutover (`backend/server.js` → `backend/src/serverless.ts`) requires owner approval, private env configuration, and credential rotation.
