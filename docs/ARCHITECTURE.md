# Technical Architecture

## 1. High-Level Style

**Modular Monolith (MERN + Incremental TypeScript)** — chosen over microservices to keep operational complexity and hosting cost at **$0** while establishing clean module boundaries inside both `frontend/` and `backend/`.

```text
sms/
├── .github/workflows/ci.yml      # Automated typecheck, lint, test, build gates
├── AGENTS.md                     # Permanent agent guardrails & constraints
├── docs/                         # Living specs, architecture, security & ADRs
├── backend/
│   ├── server.js                 # Legacy entry (kept intact for live Vercel prod)
│   ├── models/Student.js         # Legacy Mongoose model
│   ├── routes/students.js        # Legacy Express routes
│   ├── src/                      # New modular TypeScript architecture
│   │   ├── config/               # Zod env schema & promise-deduped DB connector
│   │   ├── middleware/           # Body allow-list validation & ObjectId guards
│   │   ├── modules/students/     # Schema, model, repository interface, routes
│   │   ├── utilities/            # Redacted JSON logger & AppError handler
│   │   ├── app.ts                # Decoupled Express factory (injectable repos)
│   │   └── server.ts             # Local TS server bootstrap
│   └── tests/                    # Vitest + Supertest API tests (in-memory repo)
└── frontend/
    └── src/
        ├── app/                  # Route orchestration & 404 screen
        ├── layouts/              # Responsive AppShell (sidebar + mobile drawer)
        ├── components/ui/        # Accessible primitives (Button, Dialog, Tabs, etc.)
        ├── context/              # ThemeContext synced to <meta name="color-scheme">
        ├── features/
        │   ├── landing/          # Editorial scrollytelling public landing page
        │   └── students/         # Preserved Dashboard, List, Add, Edit, Details
        ├── lib/                  # API client (Zod-validated) & opt-in mockStore
        ├── styles/               # tokens.css & global.css (Tailwind v4)
        ├── types/                # Shared frontend Zod schemas & role definitions
        └── test/                 # Vitest + Testing Library component tests
```

## 2. Backend Incremental Migration Strategy

Because `backend/vercel.json` currently routes all production traffic to `backend/server.js`, Phase 1 introduces the new TypeScript modular backend **alongside** the legacy files without altering `backend/server.js`. This guarantees zero risk to the live deployment.

Phase 2 will expand `backend/src/modules/` (`auth`, `institutions`, `users`, `guardians`, `academics`). Phase 5 will perform the verified cutover to the compiled output after staging sign-off.

## 3. Frontend Architecture

- **State & Data:** TanStack Query manages server state, caching, retries, and invalidation. React Hook Form + Zod handle form validation consistently on client and server.
- **Explicit Sample Mode:** When no local backend is running, the user may click **"Explore with sample data"** (or set `VITE_USE_MOCK_API=true`). Sample data persists solely in `localStorage` under `scholia-synthetic-students-v1` and is visibly badged everywhere so it can never be mistaken for live database records.
- **Motion:** Uses native CSS Scroll-Driven Animations (`@supports` guarded) plus Motion (`motion/react`) wrapped in `<MotionConfig reducedMotion="user">`.
- **Bundle Splitting:** Manual Rollup chunks separate `react`, `motion`, and `data` (`@tanstack/react-query` + `zod`) for fast first paint.
