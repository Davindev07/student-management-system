# Testing, Deployment & Preservation Strategy

## 1. Automated Testing Strategy (`docs/TESTING.md`)

| Layer | Tool | Scope | Live DB? |
|---|---|---|---|
| Backend type safety | TypeScript (`tsc --noEmit`) | `backend/src/` | No |
| Backend lint | ESLint 9 + `typescript-eslint` | `backend/src/`, `backend/tests/` | No |
| Backend API tests | Vitest 2 + Supertest | CRUD, validation, mass-assignment stripping, ObjectId check, logger redaction | No (in-memory repo) |
| Legacy backend syntax | `node --check` | `server.js`, `models/Student.js`, `routes/students.js` | No |
| Frontend type safety | TypeScript (`tsc --noEmit`) | `frontend/src/` | No |
| Frontend lint | ESLint 9 + `react-hooks` | `frontend/src/` | No |
| Frontend component tests | Vitest 2 + Testing Library + jsdom | Landing hierarchy & role tabs, sample CRUD store, search filter, 404 | No |
| Browser & responsive QA | Playwright (local Chrome/Edge) | 10 viewports (`320–1920px`), dark/light, drawer, CRUD flow, console errors | No (sample mode) |
| Accessibility | `axe-core` via Playwright | Landing (light/dark), Dashboard, Students, Add form | No |

GitHub Actions workflow (`.github/workflows/ci.yml`) runs backend and frontend checks automatically on PRs to `main` and pushes to `upgrade/**` using zero paid services.

## 2. Existing Functionality Preservation Plan

| Existing Route | Legacy Behavior | Phase 1 Route & Behavior |
|---|---|---|
| `/` | Dashboard (students count, classes, recent) | `/` now hosts the public **Landing Page**; Dashboard lives at `/app` and `/dashboard` |
| `/students` | List, search, delete (`window.confirm`) | Preserved at `/students` with deferred search, mobile cards, and native `<dialog>` delete confirmation |
| `/add` | Add student form | Preserved at `/add` with React Hook Form + Zod validation & inline errors |
| `/edit/:id` | Edit student form (missing error catch) | Preserved at `/edit/:id` with loading skeletons, error state & retry |
| `/student/:id` | Detail view (missing error catch) | Preserved at `/student/:id` with clean `<dl>` layout & error recovery |
| Theme toggle | Emoji button (`🌙`/`☀️`), `sms-theme` key | Preserved with Lucide icons, `<meta name="color-scheme">` + OS preference support |

## 3. Deployment Strategy (Production Frozen Until Phase 5)

- **Live production URL:** `https://student-management-system-hmt8.vercel.app/`
- **Legacy Vercel topology:** Two Vercel projects from the same repo (`backend` root using `@vercel/node` → `server.js`; `frontend` root using Vite SPA rewrite in `frontend/vercel.json`) backed by MongoDB Atlas.
- **Zero-cost policy:** All Phase 1–5 dependencies are MIT/Apache/ISC/OFL open source. Local development uses loopback MongoDB (`127.0.0.1:27017`) or browser synthetic sample mode.
- **Phase 5 cutover rule:** No production deployment, environment variable edit, or Atlas schema migration may run until the owner manually rotates credentials and approves a staging verification report.
