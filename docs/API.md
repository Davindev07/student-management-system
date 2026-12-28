# API Conventions & Contract

## 1. Base Endpoints (Phase 1 Modular Backend `backend/src/`)

| Method | Path | Description | Auth (Phase 1) |
|---|---|---|---|
| `GET` | `/` | Service metadata (`service`, `status`, `phase`) | Public |
| `GET` | `/api/health` | Health check (`{ status: "healthy" }`) | Public |
| `GET` | `/api/students` | List students (bounded to 500, newest first) | Legacy-compatible; **Phase 2 RBAC required before cutover** |
| `GET` | `/api/students/:id` | Fetch single student (24-hex ObjectId validated) | Legacy-compatible; Phase 2 RBAC |
| `POST` | `/api/students` | Create student (strict Zod allow-list) | Legacy-compatible; Phase 2 RBAC |
| `PUT` | `/api/students/:id` | Update student (partial Zod allow-list, `$set`) | Legacy-compatible; Phase 2 RBAC |
| `DELETE` | `/api/students/:id` | Delete student | Legacy-compatible; Phase 2 RBAC |

## 2. Standard Error Envelope

New endpoints return a structured `error` object while keeping top-level `message` for backward compatibility with the legacy frontend:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "One or more fields failed validation.",
    "details": [{ "field": "name", "message": "Full name is required." }]
  },
  "message": "One or more fields failed validation."
}
```

Common error codes: `INVALID_ID` (400), `VALIDATION_ERROR` (400), `STUDENT_NOT_FOUND` (404), `NOT_FOUND` (404), `INTERNAL_SERVER_ERROR` (500). Phase 2 adds `UNAUTHENTICATED` (401) and `FORBIDDEN` (403).

## 3. Phase 2+ Versioning & Pagination Conventions

- Introduce pagination (`?page=1&limit=25`, max `100`) and server-side search filters on list endpoints in Phase 2.
- Prefix new academic platform domains cleanly under `/api/v1/` (e.g., `/api/v1/auth`, `/api/v1/institutions`, `/api/v1/attendance`, `/api/v1/parent/children`).
- Accept `application/json` capped at `64kb` for standard mutations.
