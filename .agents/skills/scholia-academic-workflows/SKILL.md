---
name: scholia-academic-workflows
description: Domain conventions for Scholia Academic OS backend modules, deny-by-default RBAC scoping, state transitions, and isolated local verification.
---

# Scholia Academic Workflows

## Security & Scope Invariants
1. **Institution Scope First:** Every query and mutation filters by `req.auth.institutionId` derived solely from the verified server-side session—never from client request bodies or query strings.
2. **Deny-by-Default State Machines:**
   - Attendance: `draft` → `submitted` → `locked` (corrections logged to `audit_logs` with actor + reason).
   - Marks / Assessments: `draft` → `submitted` → `returned` / `approved` → `published`. Student and Parent APIs **MUST** filter strictly to `status: "published"`.
   - Assignments: `draft` → `published` → `closed`; submissions: `submitted` → `reviewed` / `resubmission_requested`.
   - Leave Requests: `pending` → `approved` / `rejected` / `cancelled`. Approved leave informs attendance views without silently overwriting recorded attendance rows.
3. **Consent-Checked Guardian Access:** Parent queries verify active `guardian_links` AND require `consentStatus === "granted"` for adult students when `institution.requireAdultGuardianConsent` is true.
4. **Uniform Error Responses:** Unauthorized/cross-tenant single-record GETs return `404` to prevent object ID enumeration.
5. **Isolated Verification:** Run integration tests only against loopback MongoDB (`127.0.0.1:27099`), never Atlas. Never read `atlas-credentials.env` or `.env` secrets.
