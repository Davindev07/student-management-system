# Scholia Academic OS — Owner Private Launch Guide (Option B: Clean Launch)

> **Your decision:** Clean launch on a **fresh, isolated database** (`scholia_prod` + separate `scholia_staging`). Existing legacy `studentDB` records remain **completely untouched, undeleted, and unmigrated**.

Never paste passwords, Atlas connection strings, or encryption keys into chat or commit them to Git. Complete every step privately in your browser/terminal.

---

## Step 1 — Rotate Exposed Atlas Credentials & Create Clean Databases (MongoDB Atlas)

1. Sign in to **MongoDB Atlas → Security → Database Access**.
2. **Delete or change password** for the previously exposed database user (from Phase 1's reported `atlas-credentials.env` exposure).
3. Create **two separate least-privilege users** (Read & Write to **one database only**):
   - **Staging user:** `scholia_staging_app` → `readWrite` on database **`scholia_staging`** only.
   - **Production user:** `scholia_prod_app` → `readWrite` on database **`scholia_prod`** only.
   - *(Notice: neither user can touch your preserved legacy `studentDB`!)*
4. Keep **Network Access** configured appropriately for Vercel serverless egress (follow Atlas + Vercel guidance; avoid unnecessarily broad permissions where static egress is available).
5. Copy the two private connection strings somewhere safe locally (password manager).

---

## Step 2 — Generate Private MFA Encryption Keys (On Your Own Machine)

Run this twice in your **own local terminal** (do not share the output):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- Save **Key #1** as Staging `MFA_ENCRYPTION_KEY`.
- Save **Key #2** as Production `MFA_ENCRYPTION_KEY`.
- **Critical:** Back up the Production `MFA_ENCRYPTION_KEY` in a password manager. If lost, existing authenticator secrets cannot be decrypted and staff MFA factors must be reset.

---

## Step 3 — Configure Vercel Environment Variables (Separately!)

In **Vercel Dashboard → Backend Project → Settings → Environment Variables**:

| Variable | Staging / Preview Value | Production Value |
| --- | --- | --- |
| `NODE_ENV` | `production` | `production` |
| `MONGODB_URI` | `scholia_staging` URI | `scholia_prod` URI |
| `FRONTEND_URL` | Exact Preview/Staging HTTPS URL | `https://student-management-system-hmt8.vercel.app` |
| `MFA_ENCRYPTION_KEY` | Private Key #1 | Private Key #2 |
| `REQUIRE_ADMIN_MFA` | `true` | `true` |
| `LOG_LEVEL` | `info` | `info` |

In **Vercel Dashboard → Frontend Project → Settings → Environment Variables**:

| Variable | Staging / Preview | Production |
| --- | --- | --- |
| `VITE_API_V1_URL` | `/api/v1` | `/api/v1` |

Verify **Build Settings** in Vercel:
- **Backend project:** Root Directory = `backend`, Build Command = `npm run vercel-build` (runs `tsc -p tsconfig.json` to create `dist/serverless.js` before Vercel bundles `api/index.js`), Framework = Other.
- **Frontend project:** Root Directory = `frontend`, Build Command = `npm run build`, Output Directory = `dist`, Framework = Vite.

---

## Step 4 — Prepare Cutover Configs (Apply Only When Ready to Deploy)

Legacy files are currently untouched on `upgrade/phase-1-foundation`. When you authorize cutover:

- **`backend/vercel.json`** (modern config — runs `npm run vercel-build` so `dist/serverless.js` always exists before `api/index.js` executes, with **`enableLegacyRoutes: false`** unconditionally closing `/api/students`):
  ```json
  {
    "buildCommand": "npm run vercel-build",
    "rewrites": [{ "source": "/(.*)", "destination": "/api/index" }]
  }
  ```
- **`frontend/vercel.json`** (same-origin `/api/:path*` proxy placed **before** SPA fallback):
  ```json
  {
    "rewrites": [
      { "source": "/api/:path*", "destination": "https://<YOUR-BACKEND-VERCEL-DOMAIN>/api/:path*" },
      { "source": "/(.*)", "destination": "/index.html" }
    ]
  }
  ```

---

## Step 5 — One-Time First Administrator Provisioning (Private, No Fake Records)

From your own local terminal inside `sms/backend/` (after `npm install`), run once for Staging and once for Production:

```powershell
# PowerShell example (replace placeholders privately; NEVER commit!)
$env:MONGODB_URI = "<YOUR-CLEAN-SCHOLIA-DB-URI>"
$env:INSTITUTION_NAME = "Your Real Institution Name"
$env:INSTITUTION_CODE = "MAIN"
$env:INSTITUTION_TYPE = "college"   # or "school"
$env:BOOTSTRAP_ADMIN_EMAIL = "admin@yourdomain.edu"
$env:BOOTSTRAP_ADMIN_FULL_NAME = "Your Name"
$env:BOOTSTRAP_ADMIN_PASSWORD = "<STRONG-UNIQUE-12+-CHAR-PASSWORD>"
npx tsx scripts/bootstrap-admin.ts --allow-remote-bootstrap
```

Immediately clear shell history / variables after running. This script:
- Creates **1 Institution + 1 Administrator account + 0 fake students**.
- Refuses to run twice if an administrator already exists.
- Refuses non-loopback DB URIs unless `--allow-remote-bootstrap` is explicitly passed.

---

## Step 6 — Immediate Mandatory MFA Enrollment

1. Open `https://<SITE-URL>/login` → sign in with your newly provisioned administrator account.
2. You will be automatically restricted to **Account & MFA** (`/platform/account`) until enrollment completes.
3. Scan the **locally rendered QR code** in Google Authenticator, Authy, 1Password, or Bitwarden.
4. Enter the 6-digit code → **Confirm MFA**.
5. **Save the 8 one-time recovery codes offline** (they are shown once and stored solely as SHA-256 hashes).

---

## Step 7 — Staging Verification → Production Cutover & Closing Old Deployments

1. Verify on **Staging/Preview** first:
   - `GET /api/health` → `200 {"status":"healthy"}`
   - `GET /api/students` → **`404`** (legacy unauthenticated bypass disabled!)
   - `GET /api/v1/students` (logged out) → **`401`**
   - `/demo` makes `0` API calls and never affects authenticated state
   - Admin login requires MFA over HTTPS `HttpOnly` `Secure` `SameSite=Lax` cookie
2. After Staging passes, promote **Backend** first, then **Frontend**.
3. **Close historical deployment bypasses:** In **Vercel Dashboard → Backend Project → Deployments**, delete or disable old historical deployment URLs from legacy `server.js` so no old URL can continue accessing unauthenticated legacy routes.
4. Confirm the old `studentDB` database remains archived separately and untouched.
