export const PLATFORM_ROLES = [
  "administrator",
  "principal",
  "hod",
  "teacher",
  "student",
  "parent"
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export type InstitutionType = "school" | "college";

export type Permission =
  | "institution:read"
  | "institution:manage"
  | "users:read"
  | "users:manage"
  | "academics:read"
  | "academics:manage"
  | "students:read_all"
  | "students:read_scoped"
  | "students:read_self"
  | "students:read_linked"
  | "students:manage"
  | "faculty:read"
  | "faculty:manage"
  | "guardians:read"
  | "guardians:manage"
  | "audit:read"
  | "workspace:read";

/**
 * Centralized OWASP deny-by-default role permission matrix.
 * Fine-grained ownership/scope checks execute in middleware and services in
 * addition to these coarse capability grants.
 */
export const ROLE_PERMISSIONS: Record<PlatformRole, ReadonlySet<Permission>> = {
  administrator: new Set<Permission>([
    "institution:read",
    "institution:manage",
    "users:read",
    "users:manage",
    "academics:read",
    "academics:manage",
    "students:read_all",
    "students:manage",
    "faculty:read",
    "faculty:manage",
    "guardians:read",
    "guardians:manage",
    "audit:read",
    "workspace:read"
  ]),
  principal: new Set<Permission>([
    "institution:read",
    "academics:read",
    "students:read_all",
    "faculty:read",
    "guardians:read",
    "audit:read",
    "workspace:read"
  ]),
  hod: new Set<Permission>([
    "institution:read",
    "academics:read",
    "students:read_scoped",
    "faculty:read",
    "workspace:read"
  ]),
  teacher: new Set<Permission>([
    "institution:read",
    "academics:read",
    "students:read_scoped",
    "workspace:read"
  ]),
  student: new Set<Permission>([
    "institution:read",
    "academics:read",
    "students:read_self",
    "workspace:read"
  ]),
  parent: new Set<Permission>([
    "institution:read",
    "academics:read",
    "students:read_linked",
    "workspace:read"
  ])
};

export function hasPermission(roles: readonly PlatformRole[], permission: Permission): boolean {
  return roles.some((role) => ROLE_PERMISSIONS[role]?.has(permission));
}

export function isStaffManager(roles: readonly PlatformRole[]): boolean {
  return roles.includes("administrator");
}

export const SESSION_COOKIE_NAME = "scholia_session";
export const CSRF_COOKIE_NAME = "scholia_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
export const RESET_TOKEN_TTL_MS = 1000 * 60 * 30; // 30 minutes
