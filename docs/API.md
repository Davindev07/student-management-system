# API Documentation — Phase 2 (`/api/v1`)

All `/api/v1/*` endpoints (except `/api/v1/auth/login` and `/api/v1/auth/reset-password`) require a valid `HttpOnly` `scholia_session` cookie. State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) additionally require the matching `X-CSRF-Token` header.

## Authentication (`/api/v1/auth`)
| Method | Path | Purpose | Rate Limited |
|---|---|---|---|
| `POST` | `/login` | Authenticate, create hashed session, set HttpOnly cookies | Yes (20 / 15m) |
| `POST` | `/logout` | Revoke session & clear cookies | — |
| `GET` | `/me` | Restore current authenticated user + institution + CSRF token | — |
| `POST` | `/change-password` | Update password & revoke all other sessions | — |
| `POST` | `/revoke-sessions` | Revoke every active session for current user | — |
| `POST` | `/admin/reset-token/:userId` | Admin-only: issue 30m single-use hashed reset token (shown once) | — |
| `POST` | `/reset-password` | Atomic single-use token reset; revokes all sessions | Yes (20 / 15m) |

## Core Institution & Role Management
| Method | Path | Permission / Scope |
|---|---|---|
| `GET` / `PATCH` | `/api/v1/institution` | `institution:read` / `institution:manage` (Admin) |
| `GET` | `/api/v1/workspace/summary` | `workspace:read` (strictly role-permitted real data) |
| `GET` / `POST` / `PATCH` | `/api/v1/users` (`/:id`) | `users:read` / `users:manage` (Admin only; paginated/filtered) |
| `GET` | `/api/v1/audit` | `audit:read` (Admin & Principal; append-only, paginated) |

## Academic Structures (`/api/v1/academics`)
| Method | Path | Permission |
|---|---|---|
| `GET` | `/overview` | `academics:read` |
| `GET` / `POST` | `/years` | `academics:read` / `academics:manage` |
| `GET` / `POST` | `/departments` | `academics:read` / `academics:manage` |
| `POST` | `/programmes` | `academics:manage` |
| `GET` / `POST` | `/groups` (`standard`/`section`/`semester`/`batch`) | `academics:read` / `academics:manage` |
| `PATCH` | `/groups/:id/archive` | `academics:manage` (non-destructive) |
| `POST` | `/subjects` | `academics:manage` |
| `POST` | `/enrollments` | `students:manage` |
| `POST` | `/teaching-assignments` | `faculty:manage` |

## Profiles & Guardian Links
| Method | Path | Scoping / Permission |
|---|---|---|
| `GET` | `/api/v1/students` | Paginated, sorted, filtered; strictly scoped by role & ownership |
| `GET` | `/api/v1/students/:id` | Uniform `404` for unauthorized or missing records |
| `POST` / `PATCH` | `/api/v1/students` (`/:id`) | `students:manage` (Admin); archival supported |
| `GET` / `POST` | `/api/v1/faculty` | `faculty:read` / `faculty:manage` |
| `GET` | `/api/v1/guardians/my-children` | Parent only; active + consent-verified links |
| `GET` / `POST` | `/api/v1/guardians` | `guardians:read` / `guardians:manage` |
| `PATCH` | `/api/v1/guardians/:id/consent` | `guardians:manage` (adult student consent control) |
| `POST` | `/api/v1/guardians/:id/revoke` | `guardians:manage` (immediate revocation) |

## Legacy Compatibility
- `/api/students` remains available **only** in legacy `backend/server.js` (for live production preservation until Phase 5) and non-production local transition (`enableLegacyRoutes: env.NODE_ENV !== "production"`).
