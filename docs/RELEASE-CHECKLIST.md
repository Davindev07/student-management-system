# Scholia Academic OS — Release Readiness Checklist

## A. Local Engineering Gates (Agent-Verified)

- [x] Recoverable local checkpoints tagged: `phase-1-checkpoint`, `phase-2-checkpoint`, `phase-3-checkpoint`, `phase-4-checkpoint`
- [x] Zero secret patterns in tracked Git diffs (`atlas-credentials.env` never opened)
- [x] Legacy production files (`backend/server.js`, `models/Student.js`, `routes/students.js`, `vercel.json`) untouched vs `main`
- [x] Backend runtime audit (`npm audit --omit=dev`): **0 vulnerabilities**
- [x] Frontend runtime audit (`npm audit --omit=dev`): **0 vulnerabilities**
- [x] Mongoose 9 `{ new: true }` deprecations migrated to `{ returnDocument: "after" }`
- [x] Serverless production handler (`backend/src/serverless.ts`) disables legacy `/api/students` routes (`enableLegacyRoutes: false`)
- [x] `Cache-Control: no-store` & `trust proxy` configured on `/api/v1`
- [x] `MFA_ENCRYPTION_KEY` & `REQUIRE_ADMIN_MFA` validated in `backend/src/config/env.ts`
- [x] Dry-run legacy migration script created & tested locally (`backend/scripts/migrate-legacy-students.ts`)
- [x] `README.md`, `SECURITY.md`, `DEPLOYMENT.md`, `RELEASE-CHECKLIST.md` updated
- [ ] Verify final backend test suite, migration dry-run, and Lighthouse scores (running in `task-780` & `task-781`)

## B. Owner Actions Required Before Remote Push / Deploy

- [ ] Review `docs/PHASE-5-REPORT.md` & `docs/FINAL-PROJECT-REPORT.md`
- [ ] Choose existing student data strategy: **Option A (Migrate)** vs **Option B (Clean DB)**
- [ ] Rotate previously exposed MongoDB Atlas credentials privately
- [ ] Generate private 32-byte `MFA_ENCRYPTION_KEY` & back it up securely
- [ ] Configure Vercel environment variables privately (Staging/Preview separate from Production)
- [ ] Explicitly approve remote Git push, `main` merge, and staging/production Vercel cutover

## C. Post-Cutover Smoke Checks (After Owner Approval)

- [ ] `GET /api/health` returns `200 {"status":"healthy"}`
- [ ] `GET /api/students` returns `404` (legacy unauthenticated bypass closed)
- [ ] `GET /api/v1/students` unauthenticated returns `401`
- [ ] `https://student-management-system-hmt8.vercel.app/` loads landing page & `/demo` makes `0` API calls
- [ ] Initial administrator completes mandatory TOTP MFA enrollment & saves recovery codes offline
- [ ] All 6 roles sign in over HTTPS with `HttpOnly` `Secure` `SameSite=Lax` cookies
- [ ] Student & Parent cannot view unpublished assessments or unlinked children
- [ ] CSV report downloads include `X-Content-Type-Options: nosniff` and neutralized formula cells
