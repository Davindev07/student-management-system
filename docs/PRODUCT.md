# Product Requirements — Academic Management & Operations Platform

> **Status:** Phase 1 Foundation · Provisional Product Name: **Scholia** (pending owner approval)

## 1. Vision

Upgrade an existing MERN Student Management System (`https://student-management-system-hmt8.vercel.app/`) into a structured, reliable, and calm **Academic Management and Operations Platform** serving both **schools** and **colleges** from Version 1.

## 2. Target Institution Models

The platform configures institution hierarchy instead of hardcoding school or college assumptions:

- **School:** `Institution → Academic Year → Standard/Class → Section → Subject`
- **College:** `Institution → Department → Programme → Academic Year → Semester → Batch → Subject`

Initial deployments operate as **single-institution instances** with `institutionId` scoping embedded in the target schema to preserve a clean path to multi-institution expansion later.

## 3. Six Primary Version 1 Roles

| Role | Core Scope |
|---|---|
| **Administrator** | Institution setup, academic calendars, user lifecycle, guardian linking, audit visibility |
| **Principal / Director** | Campus-wide attendance & academic overview, circular approvals, readiness monitoring |
| **HOD / Supervisor / Academic Coordinator** | Department or stage coordination, subject allocation, assessment verification |
| **Teacher / Faculty** | Daily attendance registers, assignments, grade entry, classroom notices |
| **Student** | Personal timetable, enrolled subjects, attendance history, assignments, published marks |
| **Parent / Guardian** | Linked children switcher, read-only attendance/marks/schedules/assignments, official notices & messaging |

Parent / Guardian access is a **Version 1 requirement**, not a deferred enhancement.

## 4. Phase 1 Scope Boundary

### Included in Phase 1
- Independent repository audit & baseline build verification
- Isolated branch (`upgrade/phase-1-foundation`) protecting production
- Modular TypeScript backend foundation (`backend/src/`) with Zod validation, redacted logging, Helmet, rate limiting, and mocked Vitest/Supertest API tests
- Frontend TypeScript + Tailwind v4 + Motion + TanStack Query + React Hook Form + Zod foundation
- Warm editorial design system (**Scholia**) supporting light and dark themes
- Immersive, responsive public landing page (`/`) with honest scope disclosure
- Preserved student CRUD routes (`/app`, `/students`, `/add`, `/edit/:id`, `/student/:id`) plus opt-in synthetic browser sample mode
- Documentation suite, ADRs, CI workflow, browser/responsive & accessibility verification

### Explicitly Deferred to Phases 2–5
- Authentication, sessions, password hashing, RBAC middleware, and institution onboarding (Phase 2)
- School/college hierarchy CRUD, attendance, timetable, and notice board (Phase 3)
- Examinations, marks ledger, assignments, and live Parent/Guardian portal (Phase 4)
- Hardening, load/security testing, and owner-approved production cutover (Phase 5)
