# Five-Phase Master Roadmap

Production (`https://student-management-system-hmt8.vercel.app/`) remains **unchanged** until explicit owner authorization during Phase 5.

## Phase 1 — Foundation, Engineering Architecture & Visual Experience *(Current)*
- Repository & security audit (no credential files accessed)
- Isolated `upgrade/phase-1-foundation` branch
- Modular TypeScript backend skeleton + centralized error handling + redacted logger + Zod schemas
- Frontend TypeScript + Tailwind CSS + semantic design tokens + accessible component primitives
- Original provisional branding (**Scholia**) & editorial scrollytelling public landing page
- Preserved student management CRUD workflows with opt-in synthetic sample mode
- CI workflow, unit/API/component tests, responsive Playwright audit, and full docs

## Phase 2 — Identity, Security & Institution Foundation
- Decide auth architecture (see ADR-002: HttpOnly cookie sessions vs. short-lived JWT + rotating refresh)
- Implement User, Session, Institution, and GuardianLink models with `institutionId` scoping
- Enforce OWASP deny-by-default RBAC middleware across all six roles
- Secure credential rotation process performed manually by owner
- Build sign-in, session management, account provisioning, and institution type setup (School vs. College)

## Phase 3 — Core Academic Structures & Daily Operations
- Implement configurable School (`AcademicYear → Standard → Section → Subject`) and College (`Department → Programme → AcademicYear → Semester → Batch → Subject`) modules
- Enrollments & teacher-subject allocations
- Attendance register (daily homeroom & lecture/batch modes) with coordinator review hooks
- Timetable & institutional notice board with audience scoping

## Phase 4 — Assessments, Assignments & Parent / Guardian Portal
- Assignments with submission tracking & due-date views
- Examinations & marks ledger with `Draft → Review → Published` states
- Complete Parent / Guardian v1 portal: linked-children switcher, attendance/marks/assignments/schedules, notices, and institutional communication threads
- Printable summaries & exportable reports (zero paid external services)

## Phase 5 — Security Hardening, Performance & Approved Rollout
- Full dependency remediation, CSP headers, penetration-style authorization matrix tests
- Staging verification with isolated non-production database
- Migration dry-run for existing student records preserving zero data loss
- Performance profiling & Lighthouse ≥ 90 verification
- Owner-approved production deployment & rollback playbook
