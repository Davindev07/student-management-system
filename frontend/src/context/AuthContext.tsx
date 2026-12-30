import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  apiV1,
  setCsrfToken,
  type AuthInstitution,
  type AuthSessionPayload,
  type AuthUser
} from "../lib/v1Api";
import { clearWorkspacePrefsForSession } from "../lib/workspacePrefs";

interface AuthContextValue {
  user: AuthUser | null;
  institution: AuthInstitution | null;
  isLoading: boolean;
  sessionExpired: boolean;
  login: (email: string, password: string, mfaCode?: string) => Promise<AuthSessionPayload>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  applySession: (data: AuthSessionPayload) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [institution, setInstitution] = useState<AuthInstitution | null>(null);
  const [isLoading, setIsLoading] = useState(
    () => !(typeof window !== "undefined" && window.location.pathname.startsWith("/demo"))
  );
  const [sessionExpired, setSessionExpired] = useState(false);

  const clearIdentity = useCallback(() => {
    setUser(null);
    setInstitution(null);
    setCsrfToken("");
    // Prevent any cached record or shortcut from one user ever showing to another user
    queryClient.clear();
    clearWorkspacePrefsForSession();
  }, [queryClient]);

  const refreshSession = useCallback(async () => {
    try {
      const data = await apiV1<AuthSessionPayload>("/auth/me");
      setUser((prev) => {
        if (prev && prev.id !== data.user.id) {
          queryClient.clear();
        }
        return data.user;
      });
      setInstitution(data.institution);
      setCsrfToken(data.csrfToken);
      setSessionExpired(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && user) {
        setSessionExpired(true);
      }
      clearIdentity();
    } finally {
      setIsLoading(false);
    }
  }, [clearIdentity, queryClient, user]);

  useEffect(() => {
    // Keep the isolated public demo strictly zero-network (no /api/v1/auth/me probe)
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/demo")) {
      return;
    }
    let active = true;
    apiV1<AuthSessionPayload>("/auth/me")
      .then((data) => {
        if (!active) return;
        setUser(data.user);
        setInstitution(data.institution);
        setCsrfToken(data.csrfToken);
        setSessionExpired(false);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setInstitution(null);
        setCsrfToken("");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string, mfaCode?: string) => {
      queryClient.clear();
      const data = await apiV1<AuthSessionPayload>("/auth/login", {
        method: "POST",
        json: { email, password, ...(mfaCode ? { mfaCode } : {}) }
      });
      setUser(data.user);
      setInstitution(data.institution);
      setCsrfToken(data.csrfToken);
      setSessionExpired(false);
      return data;
    },
    [queryClient]
  );

  const applySession = useCallback(
    (data: AuthSessionPayload) => {
      queryClient.clear();
      setUser(data.user);
      setInstitution(data.institution);
      setCsrfToken(data.csrfToken);
      setSessionExpired(false);
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await apiV1("/auth/logout", { method: "POST" });
    } catch {
      // Clear local state regardless of transient network failure
    } finally {
      clearIdentity();
      setSessionExpired(false);
    }
  }, [clearIdentity]);

  return (
    <AuthContext.Provider
      value={{ user, institution, isLoading, sessionExpired, login, logout, refreshSession, applySession }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
