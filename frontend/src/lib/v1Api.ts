/**
 * Typed client for the authenticated `/api/v1` API.
 *
 * Security invariants:
 * - Uses HttpOnly cookie sessions (`credentials: "include"`); NEVER stores auth tokens in localStorage.
 * - Attaches `X-CSRF-Token` automatically on state-changing requests.
 * - NEVER silently falls back to synthetic sample data on API failure.
 */
const API_V1_BASE = import.meta.env.VITE_API_V1_URL || "/api/v1";

let inMemoryCsrfToken = "";

export function setCsrfToken(token: string): void {
  inMemoryCsrfToken = token;
}

function readCsrfCookie(): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)scholia_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiV1<T>(
  path: string,
  options: RequestInit & { json?: unknown } = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  if (options.json !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const token = inMemoryCsrfToken || readCsrfCookie();
    if (token) {
      headers.set("X-CSRF-Token", token);
    }
  }

  const response = await fetch(`${API_V1_BASE}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const code = payload?.error?.code || "REQUEST_FAILED";
    const message =
      payload?.error?.message || payload?.message || `Request failed (${response.status}).`;
    throw new ApiError(response.status, code, message, payload?.error?.details);
  }

  return payload as T;
}

export interface AuthUser {
  id: string;
  institutionId: string;
  email: string;
  fullName: string;
  roles: Array<"administrator" | "principal" | "hod" | "teacher" | "student" | "parent">;
  mustChangePassword: boolean;
  mfaEnrollmentRequired?: boolean;
  canSwitchDemoRoles?: boolean;
  impersonatedBy?: { email: string } | null;
}

export interface AuthInstitution {
  id: string;
  name: string;
  code: string;
  type: "school" | "college";
  timezone: string;
  requireAdultGuardianConsent: boolean;
  isSandbox?: boolean;
  sandboxExpiresAt?: string | null;
  terminology?: {
    groupPrimary: string;
    groupSecondary: string;
    unit: string;
    track: string;
  };
}

export interface AuthSessionPayload {
  user: AuthUser;
  institution: AuthInstitution | null;
  csrfToken: string;
  expiresAt?: string;
}
