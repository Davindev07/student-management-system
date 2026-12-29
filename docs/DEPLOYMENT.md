# Scholia Academic OS — Deployment & Cutover Plan

> **Status:** Prepared locally during Phase 5. **No remote pushes, merges, Vercel changes, or production deployments have been executed.**

## 1. Current Production Baseline (Untouched)

- **Repository:** `https://github.com/Davindev07/student-management-system.git` (`main` branch untouched at `3136fb2`).
- **Existing live frontend URL:** `https://student-management-system-hmt8.vercel.app/`
- **Legacy backend config:** `sms/backend/vercel.json` currently routes `/(.*)` to legacy `server.js` (kept untouched until owner approves cutover).
- **Frontend config:** `sms/frontend/vercel.json` rewrites `/(.*)` to `/index.html`.

## 2. Target Same-Origin Production Architecture

Same-origin routing eliminates cross-site cookie blockers (`SameSite=Lax` works reliably over HTTPS):

- **Frontend Vercel project** (`rootDirectory: frontend`, build: `npm run build`, output: `dist`):
  - Proxy `/api/:path*` → backend Vercel URL (placed **before** the SPA fallback rewrite `/(.*)` → `/index.html`).
  - Set `VITE_API_V1_URL=/api/v1` (relative same-origin path).
- **Backend Vercel project** (`rootDirectory: backend`, build: `npm run build`):
  - Point serverless entrypoint to compiled **`dist/serverless.js`** (built from `backend/src/serverless.ts`).
  - **`enableLegacyRoutes: false` is hardcoded** inside `serverless.ts` so legacy unauthenticated `/api/students` endpoints are permanently disabled.
  - Note: Do **not** run automatic database migrations, admin creation, or seed scripts inside Vercel build commands.

### Proposed `frontend/vercel.json` for Cutover (Apply Only Upon Owner Approval)

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://<BACKEND-PROJECT-HOST>/api/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

### Proposed `backend/vercel.json` for Cutover (Apply Only Upon Owner Approval)

`dist/` is gitignored, so Vercel **must** run `npm run vercel-build` before bundling `api/index.js` (which wraps compiled `dist/serverless.js` cleanly in CommonJS with `enableLegacyRoutes: false`):

```json
{
  "buildCommand": "npm run vercel-build",
  "rewrites": [{ "source": "/(.*)", "destination": "/api/index" }]
}
```

## 3. Required Owner-Managed Environment Variables

Set privately inside the Vercel Dashboard (separate values for **Preview/Staging** and **Production** — never commit or share in chat):

### Backend Project

| Variable | Required in Production | Format / Purpose |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` |
| `MONGODB_URI` | Yes | Rotated MongoDB Atlas connection string with least-privilege DB user |
| `FRONTEND_URL` | Yes | Exact HTTPS origin, e.g. `https://student-management-system-hmt8.vercel.app` (CORS + CSRF Origin check) |
| `MFA_ENCRYPTION_KEY` | Yes | Fresh 32-byte key (generate privately via `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`); **back up securely** |
| `REQUIRE_ADMIN_MFA` | Recommended | `true` (defaults to `true` when `NODE_ENV=production`) |
| `LOG_LEVEL` | Optional | `info` |

### Frontend Project

| Variable | Required | Value |
| --- | --- | --- |
| `VITE_API_V1_URL` | Yes | `/api/v1` |

## 4. Existing Student Data Migration Decision (Owner Choice Required)

A dry-run-by-default migration script is ready at `backend/scripts/migrate-legacy-students.ts` (rehearsed cleanly against synthetic loopback MongoDB). It **never** modifies or deletes the source `students` collection and refuses non-loopback URIs unless `--allow-remote-migration` is explicitly supplied.

Owner options before cutover:
1. **Option A — Preserve & Migrate:** Back up Atlas, run `migrate-legacy-students.js` (first dry-run, then `--apply`) into a provisioned `Institution` record, and verify record counts.
2. **Option B — Clean Launch:** Point Scholia to a fresh database/namespace while archiving the legacy `students` database read-only separately.

## 5. Safe Cutover Order & Fail-Closed Rollback

1. Rotate previously exposed MongoDB Atlas credentials privately.
2. Generate and store `MFA_ENCRYPTION_KEY` and other env vars in Vercel (staging first, then production).
3. Deploy **staging/preview** with an isolated synthetic database and verify HTTPS cookies, MFA enrollment, all 6 role dashboards, `/demo` zero-API isolation, and `401`/`404` checks on legacy routes.
4. Upon explicit owner approval, promote **backend** first (confirm `/api/students` returns `404` and `/api/health` returns `200`).
5. Promote **frontend** with same-origin `/api/:path*` rewrite.
6. Bootstrap initial administrator account and immediately enroll TOTP MFA + store offline recovery codes.
7. **Rollback rule:** Never roll back to the unauthenticated legacy `server.js`. If cutover fails, serve a fail-closed maintenance response until the authenticated backend build is restored.

## 6. Free-Tier Cost & Capacity Notes

- **₹0-first infrastructure:** Vercel Hobby + MongoDB Atlas M0 + zero paid third-party APIs.
- **Expected demo capacity:** `scrypt(65536, 8, 2)` takes ~843 ms and ~32 MB RSS locally; monitor Vercel cold-start latency and concurrent login bursts on free-tier 1-vCPU functions.
