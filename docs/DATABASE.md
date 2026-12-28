# Database Design Proposal

## 1. Existing Production Schema (Legacy — Preserved Untouched)

Collection: `students` (`backend/models/Student.js`)

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `name` | String (required) | Full name |
| `rollNo` | String (required) | Student roll number (unindexed in legacy) |
| `className` | String (required) | Free-text class label |
| `email`, `phone`, `address`, `dob` | String | Optional contact fields |
| `createdAt` | Date | Default `Date.now` |

In the new modular `backend/src/modules/students/student.model.ts`, we add `trim`, `maxlength`, `versionKey: false`, and indexes on `{ createdAt: -1 }` and `{ rollNo: 1 }`.

## 2. Proposed Target Schema (Phases 2–4, Not Yet Created in DB)

Every collection carries `institutionId` so single-institution deployments can expand safely to multi-institution later without destructive schema rewrites.

### Identity & Governance (Phase 2)
- `institutions`: `{ _id, name, type: "school" | "college", slug, timezone, activeAcademicYearId, createdAt }`
- `users`: `{ _id, institutionId, email (unique per inst), passwordHash, roles[], fullName, status, lastLoginAt }`
- `sessions`: `{ _id, userId, refreshTokenHash, expiresAt, userAgent, revokedAt }`
- `guardian_links`: `{ _id, institutionId, guardianUserId, studentId, relationship, status: "active" | "revoked", verifiedBy, verifiedAt }`

### Configurable Academic Hierarchy (Phase 3)
- `academic_years`: `{ _id, institutionId, label, startsOn, endsOn, isCurrent }`
- **School mode:** `standards` → `sections` → `subjects`
- **College mode:** `departments` → `programmes` → `semesters` → `batches` → `subjects`
- **Shared pivot:** `cohorts` (`kind: "section" | "batch"`, `institutionId`, `academicYearId`, `parentRef`, `label`) so attendance, timetables, assignments, and notices reference a unified `cohortId`.
- `enrollments`: `{ _id, institutionId, studentId, cohortId, academicYearId, rollNo, status }`
- `teaching_allocations`: `{ _id, institutionId, teacherUserId, subjectId, cohortId, academicYearId }`

### Operations & Assessments (Phases 3–4)
- `attendance_sessions` & `attendance_entries`
- `assignments` & `submissions`
- `exams` & `marks` (`state: "draft" | "review" | "published"`)
- `notices` (audience scoped by role / department / cohort)
- `message_threads` (parent ↔ coordinator/teacher communication)
- `audit_logs` (append-only actor, action, target, timestamp, redacted metadata)

## 3. Non-Destructive Migration Path (Phase 5)

Existing `students` documents remain readable via backward-compatible field mapping (`rollNo`, `className`). A dry-run script in Phase 5 will generate corresponding `enrollments` and `cohorts` records inside a staging clone before any owner-approved production cutover.
