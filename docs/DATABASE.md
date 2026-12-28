# Database Schema & Index Summary (Implemented in Phase 2)

All Phase 2 schemas live in `backend/src/modules/core/models.ts` and are **verified against an isolated local MongoDB 8.3 daemon** (`127.0.0.1:27099`, never production Atlas).

| Collection | Purpose | Key Unique / Compound / TTL Indexes |
|---|---|---|
| `institutions` | School/college config, timezone, adult consent flag | `{ code: 1 }` (unique) |
| `users` | Auth accounts, `scrypt` hash (`select: false`), roles, status | `{ institutionId: 1, email: 1 }` (unique), `{ institutionId: 1, roles: 1, status: 1 }` |
| `sessions` | Opaque token SHA-256 hash, CSRF token, revocation | `{ tokenHash: 1 }` (unique), `{ expiresAt: 1 }` (TTL `0s`) |
| `password_reset_tokens` | Single-use hashed recovery tokens | `{ tokenHash: 1 }` (unique), `{ expiresAt: 1 }` (TTL `0s`) |
| `rate_limits` | Shared serverless-safe rate limit buckets | `{ key: 1 }` (unique), `{ resetAt: 1 }` (TTL `0s`) |
| `academic_years` | Institutional academic calendar cycles | `{ institutionId: 1, label: 1 }` (unique) |
| `departments` | College departments / school wings + `hodUserId` | `{ institutionId: 1, code: 1 }` (unique) |
| `programmes` | Degree / course tracks under department | `{ institutionId: 1, code: 1 }` (unique) |
| `academic_groups` | Unified `standard`/`section`/`semester`/`batch` | `{ institutionId: 1, academicYearId: 1, code: 1 }` (unique), `{ institutionId: 1, departmentId: 1, kind: 1 }` |
| `subjects` | Curriculum subjects linked to dept/programme/group | `{ institutionId: 1, code: 1 }` (unique) |
| `student_profiles` | Upgraded student records, `isAdult`, archive status | `{ institutionId: 1, rollNo: 1 }` (unique), `{ institutionId: 1, currentGroupId: 1, status: 1 }` |
| `faculty_profiles` | Staff records & linked user accounts | `{ institutionId: 1, employeeCode: 1 }` (unique), `{ institutionId: 1, departmentId: 1, status: 1 }` |
| `student_enrollments` | Year-scoped enrollment & roll number history | `{ institutionId: 1, studentId: 1, academicYearId: 1 }` (unique), `{ institutionId: 1, academicYearId: 1, groupId: 1, rollNoInYear: 1 }` (unique) |
| `teaching_assignments` | Faculty ↔ subject ↔ group ↔ year allocation | `{ institutionId: 1, facultyId: 1, subjectId: 1, groupId: 1, academicYearId: 1 }` (unique), `{ institutionId: 1, teacherUserId: 1, status: 1 }` |
| `guardian_links` | Verified parent ↔ student links + adult consent state | `{ institutionId: 1, guardianUserId: 1, studentId: 1 }` (unique), `{ institutionId: 1, studentId: 1, status: 1 }` |
| `audit_logs` | Append-only redacted security & admin event log | `{ institutionId: 1, createdAt: -1 }`, `{ action: 1, createdAt: -1 }` |

## Same-Origin Production Cutover Strategy (Planned for Phase 5)
Configure Vercel `frontend/vercel.json` to rewrite `/api/:path*` to the deployed Express TypeScript API origin so `scholia_session` (`HttpOnly`, `Secure`, `SameSite=Lax`) and `scholia_csrf` operate strictly first-party same-origin with zero third-party cookie blockage.
