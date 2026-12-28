# Security Architecture, Findings & Permanent Restrictions

## 1. Permanent Phase 1 Restrictions (Observed)

- `atlas-credentials.env` (located in the parent workspace directory outside `sms/`) was **never** opened, read, inspected, printed, searched, or copied.
- No `.env` or `.env.example` secret values were read or included in content searches.
- No connection was made to production MongoDB Atlas.
- No production data, environment variables, branches, or Vercel deployments were touched.

## 2. Unresolved Secret-File Exposure — Manual Rotation Guidance

A file named `atlas-credentials.env` exists in the parent directory outside the `sms/` Git repository (`d:\Projects\student-management-system-final\atlas-credentials.env`). Because its presence was previously flagged as an exposure risk, the owner should perform these steps **manually** outside any AI session:

1. **Rotate MongoDB Atlas credentials:** In Atlas → *Database Access*, create a new database user with a strong generated password and least-privilege role (`readWrite` on the target DB only), update `MONGODB_URI` in Vercel backend environment variables, verify production health, then delete the old database user.
2. **Review Network Access:** Restrict Atlas IP allowlists where practical once hosting egress strategy is finalized.
3. **Relocate / remove plaintext file:** Move credentials into a password manager (e.g., Bitwarden / 1Password) and securely delete `atlas-credentials.env` from the project workspace.
4. **Verify Git history:** Confirm `atlas-credentials.env` is ignored and was never pushed to any public GitHub remote (it is currently outside `sms/.git`, and `sms/.gitignore` now explicitly blocks `*.env` and `atlas-credentials.env`).

## 3. Baseline Security Audit Findings (Existing Legacy Code)

| Finding | Location | Severity | Phase 1 Status | Target Fix Phase |
|---|---|---|---|---|
| No authentication or RBAC on `/api/students` | `backend/routes/students.js` | Critical | Documented; legacy kept untouched for prod availability | Phase 2 |
| Mass-assignment (`new Student(req.body)` & `findByIdAndUpdate(id, req.body)`) | `backend/routes/students.js` | High | Fixed in new modular `backend/src/` via Zod allow-listing | Phase 5 cutover |
| Unbounded `Student.find()` query | `backend/routes/students.js` | Medium | Bounded to `.limit(500)` in new `student.repository.ts`; pagination in Phase 2 | Phase 2 |
| Malformed ObjectId causes raw 500 error | `backend/routes/students.js` | Low | Fixed in new `validateObjectIdParam` middleware (returns 400) | Phase 5 cutover |
| Raw `err` logged via `console.error` | `backend/server.js` | Medium | Replaced in `backend/src/` with structured redacted logger | Phase 5 cutover |
| Permissive CORS (`*`) when `FRONTEND_URL` unset | `backend/server.js` | Medium | Default deny (`origin: false`) unless allow-listed in `src/app.ts` | Phase 2 / 5 |
| No security headers / rate limiting | `backend/server.js` | Medium | Added `helmet` & `express-rate-limit` in `src/app.ts` | Phase 5 cutover |
| `npm audit` vulnerabilities (legacy lockfiles) | `frontend/` & `backend/` | High / Critical | Recorded baseline (see Phase 1 report) | Phase 2 / 5 |

## 4. Deny-by-Default Authorization Model (Proposed for Phase 2)

Every non-public API route in Phase 2 will follow OWASP deny-by-default rules:

| Resource / Action | Admin | Principal | HOD | Teacher | Student | Parent |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Institution config | CRUD | Read | Read | Read | — | — |
| Users & role grants | CRUD | Read | Read (dept) | — | Self (Read) | Self (Read) |
| Guardian links | CRUD | Read | Read (dept) | Read (roster) | Read (self) | Read (own links) |
| Student profiles | CRUD | Read | Read (dept) | Read (assigned) | Read (self) | Read (linked only) |
| Attendance | CRUD | Read | Read/Review (dept) | Create/Update (assigned) | Read (self) | Read (linked only) |
| Assignments | CRUD | Read | Read (dept) | CRUD (assigned) | Read/Submit (self) | Read (linked only) |
| Exams & Marks | CRUD | Read/Approve | Review (dept) | Enter (assigned) | Read (published self) | Read (published linked) |
| Notices | CRUD | CRUD/Approve | Create (dept) | Create (class) | Read (scoped) | Read (scoped) |

All records will include `institutionId` scoping, and **every** query checks both `role` **and** resource ownership (e.g., `guardianId` link table membership for Parent requests).

## 5. Logging & Data Privacy Rules

`backend/src/utilities/logger.ts` automatically redacts keys matching `password`, `token`, `authorization`, `cookie`, `set-cookie`, `mongodb_uri`, `mongouri`, `secret`, `apikey`, `api_key`, `email`, `phone`, and `address`.
