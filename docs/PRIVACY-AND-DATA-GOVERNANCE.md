# Privacy & Data Governance — Scholia Academic OS

> **Status:** Draft owner-reviewable governance document prepared for launch readiness. Not legal advice and **not** a certification of DPDP, GDPR, FERPA, COPPA, SOC 2, or ISO compliance. Formal legal review is recommended before paid commercial operation.

## 1. Data Inventory & Processing Purposes

| Data Category | Storage | Purpose | Sensitivity |
| --- | --- | --- | --- |
| User accounts (`fullName`, `email`, `roles`, `status`, `passwordHash`) | MongoDB `users` | Authentication, RBAC, account lifecycle | Personal / Auth |
| Sessions (`tokenHash`, `csrfToken`, `userAgent`, `expiresAt`, `revokedAt`) | MongoDB `sessions` | Server-backed session revocation & expiry | Security |
| TOTP MFA (`secretCiphertext`, `recoveryCodeHashes`, `lastUsedStep`) | MongoDB `mfafactors` | Strong authentication & replay prevention | High |
| Invitations & reset tokens (`tokenHash`, `email`, `roles`, `expiresAt`) | MongoDB `invitations`, `passwordresettokens` | Single-use onboarding & assisted recovery | Security |
| Institution & academic hierarchy | MongoDB `institutions`, `academicyears`, `departments`, `programmes`, `academicgroups`, `subjects` | School/college structure scoping | Operational |
| Student & faculty profiles / enrollments / assignments | MongoDB `studentprofiles`, `facultyprofiles`, `studentenrollments`, `teachingassignments` | Academic administration & scoping | Personal / Education |
| Academic operations (attendance, timetable, assessments, assignments, submissions, leaves, notices) | MongoDB operations collections | Daily school/college workflows | Personal / Education |
| Guardian links (`consentStatus`, `status`, `verifiedByUserId`) | MongoDB `guardianlinks` | Explicit family access & adult consent gating | Sensitive / Minors |
| Append-only redacted audit logs | MongoDB `auditlogs` | Security forensics & accountability | Operational / Security |
| Browser preferences (`color-scheme`, `scholia-sound-*`, `scholia-reduced-motion`, `scholia-table-density`, `scholia-ws-prefs:*`) | Client `localStorage` | Non-sensitive UI preferences & scoped shortcuts | Low (cleared on logout for workspace prefs) |

## 2. Cookies & Tracking Policy

Scholia uses **strictly essential cookies only** and zero advertising cookies, behavioral analytics scripts, or fingerprinting:

| Cookie | Attributes | Purpose |
| --- | --- | --- |
| `scholia_session` | `HttpOnly`, `Secure` (prod), `SameSite=Lax`, `Path=/` | Opaque random session identifier (only SHA-256 hash stored server-side) |
| `scholia_csrf` | `Secure` (prod), `SameSite=Lax`, `Path=/` | Double-submit CSRF token paired with `X-CSRF-Token` header & `Origin` validation |

No cookie consent banner is shown because no non-essential tracking cookies are set.

## 3. Infrastructure & External Processors

| Provider | Role | Notes |
| --- | --- | --- |
| **Vercel** | Hosting (frontend static SPA + serverless API functions) | Deployment Protection active on Preview staging; Hobby plan commercial terms must be verified prior to paid launch. |
| **MongoDB Atlas** | Database storage | Isolated databases per environment (Option B — Clean Launch: `scholia_staging`, `scholia_prod`; legacy `studentDB` untouched). |
| **Google Fonts** | Public webfont stylesheet | Fonts loaded with non-blocking preload-swap; zero user PII transmitted intentionally. |

Excluded by design (₹0-first): No external email API, no file-storage bucket, no AI API, no analytics vendor, no payment gateway. QR codes for TOTP MFA are generated **locally in the browser** via `qrcode`.

## 4. Children's Privacy & Adult-Student Consent

- Guardians **never** receive automatic student access. Every guardian link requires explicit administrator creation and verification.
- For adult college students (`isAdult: true`), `requireAdultGuardianConsent` gates guardian access until `consentStatus === "granted"`.
- Revoking a guardian link terminates access immediately across dashboards, profiles, search, attendance, assessments, leaves, and notices.
- Public `/demo` runs strictly in browser memory/local state using fictional data only.

## 5. Statutory Context — India DPDP Act, 2023 & DPDP Rules, 2025

Per official MeitY / PIB notification records:
- **Notification date:** November 13–14, 2025 (Official Gazette publication Nov 13, 2025; public release Nov 14, 2025).
- **Staggered commencement timeline:**
  1. **Immediate (Nov 13, 2025):** Rules 1, 2, and 17–21 (preliminary provisions & Data Protection Board establishment framework).
  2. **1 year after notification:** Rule 4 (Consent Manager registration and compliance).
  3. **18 months after notification:** Rules 3, 5–16, and 22–23 (core Data Fiduciary obligations, notices, safeguards, breach notification, and Data Principal rights).

Institutions adopting Scholia act as primary **Data Fiduciaries** for the personal data they upload and must verify their own notices, parental consent workflows, retention rules, and applicable regional laws (including GDPR/FERPA where serving non-India jurisdictions).

## 6. Retention, Backups, Recovery & User Rights

- **Archival over destructive deletion:** Student/academic records favor deactivation and archival to preserve institutional transcripts and audit integrity.
- **Session & token TTL cleanup:** Expired sessions, reset tokens, invitations, and rate-limit buckets are both enforced in application logic (independent of MongoDB background sweep) and indexed with TTL.
- **Data access, correction & deletion requests:** Users contact their institution administrator first, or submit a request via `/contact?category=privacy` (`davinpatel.work@gmail.com`). Requests are handled manually with identity verification; institutional retention obligations may require archival rather than hard deletion.
- **Free-tier limitation:** MongoDB Atlas M0 and Vercel Hobby do not include enterprise automated point-in-time recovery, custom SLAs, or formal DPAs; owners must configure scheduled `mongodump` backups off-host before storing critical live records.

## 7. Responsible Disclosure & Privacy Contact

- **Privacy & data requests:** `davinpatel.work@gmail.com` (`Scholia — Privacy Request`)
- **Security reports (private):** `davinpatel.work@gmail.com` (`Scholia — Security Report`)
- Never send passwords, MFA secrets, recovery codes, session tokens, or real student rosters by email.
