# Scholia (Provisional Name) — Academic Management Platform

> **Phase 1 of 5 (Foundation & Visual Experience)** — Upgraded on isolated branch `upgrade/phase-1-foundation`.
> Existing live production (`https://student-management-system-hmt8.vercel.app/`) remains **untouched** until owner-approved Phase 5 cutover.

Upgrading a MERN Student Management System into a modular, accessible Academic Management and Operations Platform for **both schools and colleges**, covering six Version 1 roles: Administrator, Principal/Director, HOD/Coordinator, Teacher/Faculty, Student, and Parent/Guardian.

## Quick Start (Local Development — Zero Production Access)

### Frontend (works immediately with opt-in synthetic sample data)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.
- `/` — Public editorial landing page (Scholia provisional identity)
- `/app` (or `/dashboard`) — Operational dashboard inside responsive AppShell
- `/students`, `/add`, `/edit/:id`, `/student/:id` — Preserved student CRUD routes

If no local backend is running, click **"Explore with sample data"** (or **"Try sample data"** in the header) to test full CRUD safely in your browser's `localStorage` using fictional sample records.

### Backend (Modular TypeScript Foundation + Legacy Entry)
```bash
cd backend
npm install
npm run dev:ts   # Starts modular TypeScript server (requires local MongoDB)
# Legacy production entrypoint remains untouched at: npm start (server.js)
```

## Verification Commands

Run inside `backend/` or `frontend/`:
```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Documentation Index

- [AGENTS.md](./AGENTS.md) — Permanent security, scope & engineering rules
- [docs/PRODUCT.md](./docs/PRODUCT.md) — Requirements, institution structures & 6 roles
- [docs/ROADMAP.md](./docs/ROADMAP.md) — Five-phase master roadmap
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Modular monolith & migration strategy
- [docs/DESIGN.md](./docs/DESIGN.md) — Warm editorial design system & tokens
- [docs/SECURITY.md](./docs/SECURITY.md) — Security findings, rotation guide & RBAC matrix
- [docs/API.md](./docs/API.md) — REST conventions & error envelope
- [docs/DATABASE.md](./docs/DATABASE.md) — Existing & proposed target schemas
- [docs/TESTING-AND-DEPLOYMENT.md](./docs/TESTING-AND-DEPLOYMENT.md) — QA, preservation & rollout plan
- [docs/decisions/](./docs/decisions/) — Architecture Decision Records (ADRs)
