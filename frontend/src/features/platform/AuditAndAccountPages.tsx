import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Laptop, ShieldCheck, Volume2 } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences, type ReducedMotionPref, type TableDensity } from "../../context/PreferencesContext";
import { useTheme, type ThemeMode } from "../../context/ThemeContext";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Field, Input, Select } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, Skeleton } from "../../components/ui/Feedback";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";

interface AuditEvent {
  _id: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  outcome: "success" | "denied" | "error";
  actorRoles: string[];
  createdAt: string;
}

interface ActiveSession {
  id: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

type SettingsTab = "profile" | "appearance" | "security" | "sessions" | "privacy";

export function AuditPage() {
  const query = useQuery({
    queryKey: ["v1", "audit"],
    queryFn: () => apiV1<{ data: AuditEvent[] }>("/audit?limit=60")
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Audit log
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Append-only, redacted security and administrative history. Passwords, tokens, and secrets are never logged.
          </p>
        </div>
        <HelpLink topic="admin-audit" />
      </div>

      <Card>
        <CardContent className="p-0">
          {query.isLoading ? (
            <div className="p-6"><Skeleton className="h-48 w-full" /></div>
          ) : (query.data?.data.length ?? 0) === 0 ? (
            <EmptyState title="No audit events recorded" description="Security and administrative actions appear here automatically." />
          ) : (
            <div className="table-scroll">
              <table className="w-full border-collapse text-left">
                <caption className="visually-hidden">Administrative and security audit log</caption>
                <thead className="bg-surface-alt/70 border-b border-border-subtle">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-[0.78rem] uppercase tracking-[0.06em] text-text-muted font-medium">Action</th>
                    <th scope="col" className="px-4 py-3 text-[0.78rem] uppercase tracking-[0.06em] text-text-muted font-medium">Resource</th>
                    <th scope="col" className="px-4 py-3 text-[0.78rem] uppercase tracking-[0.06em] text-text-muted font-medium">Outcome</th>
                    <th scope="col" className="px-4 py-3 text-[0.78rem] uppercase tracking-[0.06em] text-text-muted font-medium">Roles</th>
                    <th scope="col" className="px-4 py-3 text-[0.78rem] uppercase tracking-[0.06em] text-text-muted font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data!.data.map((ev) => (
                    <tr key={ev._id} className="border-b border-border-subtle last:border-b-0">
                      <td className="px-4 py-3 font-mono text-[0.82rem] text-text">{ev.action}</td>
                      <td className="px-4 py-3 text-[0.85rem] text-text-muted">{ev.resourceType}</td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={ev.outcome === "success" ? "success" : ev.outcome === "denied" ? "warning" : "danger"}>
                          {ev.outcome}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-[0.8rem] text-text-muted">{ev.actorRoles.join(", ") || "—"}</td>
                      <td className="px-4 py-3 text-[0.8rem] text-text-muted tabular-nums">
                        {new Date(ev.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Renders a local data-URL QR image using `qrcode` directly in the browser.
 * Authenticator secrets are NEVER transmitted to any external QR service.
 */
function LocalQrCode({ value }: { value: string }) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    void import("qrcode")
      .then((mod) => mod.default.toDataURL(value, { width: 176, margin: 1, color: { dark: "#29241D", light: "#FFFFFF" } }))
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value]);

  if (!dataUrl) return null;
  return (
    <img
      src={dataUrl}
      width={176}
      height={176}
      alt="QR code for authenticator app enrollment"
      className="rounded-[var(--radius-md)] border border-border bg-white p-2"
    />
  );
}

export function AccountPage() {
  const { user, institution, logout, refreshSession } = useAuth();
  const { preference, setTheme } = useTheme();
  const {
    soundEnabled,
    toggleSoundWithFeedback,
    scrollSoundEnabled,
    toggleScrollSoundWithFeedback,
    soundVolume,
    setSoundVolume,
    scrollSoundVolume,
    setScrollSoundVolume,
    playScrollTestCue,
    reducedMotion,
    setReducedMotion,
    tableDensity,
    setTableDensity,
    playCue,
    playTestCue,
    lastSoundStatus,
    lastSoundMessage
  } = usePreferences();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<SettingsTab>("security");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [mfaReauthPassword, setMfaReauthPassword] = useState("");
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const isImpersonating = Boolean(user?.impersonatedBy);

  const mfaStatus = useQuery({
    queryKey: ["v1", "mfa", "status"],
    queryFn: () =>
      apiV1<{ enabled: boolean; mandatory?: boolean; enrollmentRequired?: boolean }>("/auth/mfa/status"),
    enabled: !isImpersonating
  });

  const sessionsQuery = useQuery({
    queryKey: ["v1", "auth", "sessions"],
    queryFn: () => apiV1<{ data: ActiveSession[] }>("/auth/sessions"),
    enabled: tab === "sessions" && !isImpersonating
  });

  const startMfa = useMutation({
    mutationFn: () =>
      apiV1<{ secret: string; otpauthUri: string }>("/auth/mfa/setup", {
        method: "POST",
        json: mfaReauthPassword ? { currentPassword: mfaReauthPassword } : {}
      }),
    onSuccess: (res) => {
      setMfaSetup(res);
      setMfaReauthPassword("");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const confirmMfa = useMutation({
    mutationFn: () =>
      apiV1<{ enabled: boolean; recoveryCodes: string[] }>("/auth/mfa/confirm", {
        method: "POST",
        json: { code: mfaCode }
      }),
    onSuccess: (res) => {
      setMfaSetup(null);
      setMfaCode("");
      setRecoveryCodes(res.recoveryCodes);
      void mfaStatus.refetch();
      void refreshSession();
      playCue("confirm", { sensitive: true });
      notify("Two-factor authentication enabled. Other active sessions were revoked.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const disableMfa = useMutation({
    mutationFn: () =>
      apiV1<{ enabled: boolean }>("/auth/mfa/disable", {
        method: "POST",
        json: { currentPassword: mfaReauthPassword }
      }),
    onSuccess: () => {
      setMfaReauthPassword("");
      setRecoveryCodes(null);
      void mfaStatus.refetch();
      notify("Two-factor authentication disabled.", "info");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const changePassword = useMutation({
    mutationFn: () =>
      apiV1("/auth/change-password", {
        method: "POST",
        json: { currentPassword, newPassword }
      }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      void refreshSession();
      notify("Password updated and other active sessions revoked.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const revokeSession = useMutation({
    mutationFn: (id: string) =>
      apiV1<{ revoked: boolean; revokedCurrent: boolean }>(`/auth/sessions/${id}`, { method: "DELETE" }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["v1", "auth", "sessions"] });
      if (res.revokedCurrent) {
        void logout();
      } else {
        notify("Session revoked.", "info");
      }
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const revokeOthers = useMutation({
    mutationFn: () => apiV1<{ revokedCount: number }>("/auth/sessions/revoke-others", { method: "POST" }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["v1", "auth", "sessions"] });
      notify(`Revoked ${res.revokedCount} other active session(s).`, "info");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const revokeAll = useMutation({
    mutationFn: () => apiV1("/auth/revoke-sessions", { method: "POST" }),
    onSuccess: () => {
      notify("All sessions revoked.", "info");
      void logout();
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Account settings
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Manage your profile, appearance, optional sound feedback, MFA, active sessions, and privacy options.
          </p>
        </div>
        <HelpLink topic="shared-mfa" label="Settings guide" />
      </div>

      {isImpersonating && (
        <div
          role="note"
          className="rounded-[var(--radius-lg)] border border-warning/40 bg-warning-soft/70 p-4 text-[0.9rem] text-text"
        >
          <strong className="font-medium">Role preview active:</strong> Password changes, authenticator MFA, and active session controls are disabled while viewing as another user. Click <strong>Return to Administrator</strong> in the bar above to manage your own administrator security settings.
        </div>
      )}

      {(user?.mfaEnrollmentRequired || mfaStatus.data?.enrollmentRequired) && (
        <div
          role="alert"
          className="rounded-[var(--radius-lg)] border border-warning/40 bg-warning-soft p-4 text-[0.9rem] text-warning"
        >
          <strong>Administrator MFA required:</strong> Enroll an authenticator app below to unlock institutional workspaces.
        </div>
      )}

      <Tabs<SettingsTab>
        ariaLabel="Account settings categories"
        value={tab}
        onChange={setTab}
        options={[
          { id: "security", label: "Security & MFA", shortLabel: "MFA" },
          { id: "sessions", label: "Active sessions", shortLabel: "Sessions" },
          { id: "appearance", label: "Appearance & sound", shortLabel: "Display" },
          { id: "profile", label: "Profile" },
          { id: "privacy", label: "Privacy & help", shortLabel: "Privacy" }
        ]}
      />

      {tab === "profile" && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Identity summary</h2>
          </CardHeader>
          <CardContent className="space-y-3 text-[0.92rem]">
            <div className="flex flex-wrap justify-between gap-2 py-2 border-b border-border-subtle">
              <span className="text-text-muted">Full name</span>
              <span className="font-medium text-text">{user?.fullName}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 py-2 border-b border-border-subtle">
              <span className="text-text-muted">Email</span>
              <span className="font-mono text-[0.86rem] text-text">{user?.email}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 py-2 border-b border-border-subtle">
              <span className="text-text-muted">Institution</span>
              <span className="text-text">{institution?.name ?? "—"}</span>
            </div>
            <div className="flex flex-wrap justify-between gap-2 py-2">
              <span className="text-text-muted">Assigned roles</span>
              <StatusBadge tone="accent">{user?.roles.join(", ")}</StatusBadge>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "appearance" && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Appearance, accessibility &amp; sound</h2>
          </CardHeader>
          <CardContent className="space-y-5">
            <Field label="Theme mode" htmlFor="pref-theme">
              <Select
                id="pref-theme"
                value={preference}
                onChange={(e) => {
                  setTheme(e.target.value as ThemeMode | "system");
                  playCue("toggle");
                }}
              >
                <option value="system">System default</option>
                <option value="light">Light (Warm Ivory)</option>
                <option value="dark">Dark (Evening Study)</option>
              </Select>
            </Field>

            <Field label="Motion preference" htmlFor="pref-motion">
              <Select
                id="pref-motion"
                value={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.value as ReducedMotionPref)}
              >
                <option value="system">Follow device setting</option>
                <option value="reduce">Reduce motion</option>
                <option value="no-preference">Allow subtle transitions</option>
              </Select>
            </Field>

            <Field label="Table density" htmlFor="pref-density">
              <Select
                id="pref-density"
                value={tableDensity}
                onChange={(e) => setTableDensity(e.target.value as TableDensity)}
              >
                <option value="comfortable">Comfortable (default)</option>
                <option value="compact">Compact (more rows visible)</option>
              </Select>
            </Field>

            <div className="pt-4 border-t border-border-subtle space-y-4">
              <label className="flex items-start gap-2.5 text-[0.9rem] text-text cursor-pointer">
                <input
                  type="checkbox"
                  data-sound="custom"
                  checked={soundEnabled}
                  onChange={() => {
                    toggleSoundWithFeedback();
                  }}
                  className="mt-1 accent-[var(--accent)]"
                />
                <span>
                  Enable subtle interface sounds (off by default; suppressed during sensitive
                  account and MFA steps).
                </span>
              </label>

              <div className="pt-3 border-t border-border-subtle space-y-3">
                <label className="flex items-start gap-2.5 text-[0.875rem] text-text cursor-pointer">
                  <input
                    type="checkbox"
                    data-sound="custom"
                    checked={scrollSoundEnabled}
                    onChange={() => toggleScrollSoundWithFeedback()}
                    className="mt-1 accent-[var(--accent)]"
                  />
                  <span>Subtle homepage scroll-section cues (independent opt-in; off by default).</span>
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex-1 min-w-[200px]">
                    <label htmlFor="pref-scroll-volume" className="text-[0.82rem] font-medium text-text-muted block mb-1.5">
                      Scroll cue volume: {Math.round(scrollSoundVolume * 100)}%
                    </label>
                    <input
                      id="pref-scroll-volume"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={scrollSoundVolume}
                      onChange={(e) => setScrollSoundVolume(Number(e.target.value))}
                      className="w-full accent-[var(--accent)]"
                    />
                  </div>
                  <Button variant="outline" size="sm" data-sound="custom" onClick={playScrollTestCue}>
                    Test scroll cue
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex-1 min-w-[200px]">
                  <label htmlFor="pref-volume" className="text-[0.84rem] font-medium text-text-muted block mb-1.5">
                    Sound volume: {Math.round(soundVolume * 100)}%
                  </label>
                  <input
                    id="pref-volume"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={soundVolume}
                    onChange={(e) => setSoundVolume(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
                <Button variant="outline" size="sm" data-sound="custom" onClick={playTestCue}>
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  Test sound
                </Button>
              </div>
              <p
                role="status"
                aria-live="polite"
                className={`text-[0.8rem] min-h-[1.1rem] m-0 ${lastSoundStatus === "blocked" ? "text-warning" : "text-text-subtle"}`}
              >
                {lastSoundMessage}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "security" && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h2 className="font-display text-[1.2rem] font-medium">Two-factor authentication (TOTP)</h2>
              <StatusBadge tone={mfaStatus.data?.enabled ? "success" : "warning"}>
                {mfaStatus.data?.enabled ? "Enabled" : "Not enabled"}
              </StatusBadge>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-[0.875rem] text-text-muted leading-relaxed">
                Authenticator secrets are encrypted at rest with AES-256-GCM and protected against code replay. QR codes are generated locally in your browser.
              </p>

              {recoveryCodes && (
                <div className="rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft p-4 space-y-2">
                  <p className="font-medium text-[0.9rem] text-warning m-0">
                    Save these one-time recovery codes now (shown once)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[0.8rem] text-text">
                    {recoveryCodes.map((c) => (
                      <span key={c}>{c}</span>
                    ))}
                  </div>
                </div>
              )}

              {!mfaStatus.data?.enabled && !mfaSetup && (
                <Button variant="outline" size="sm" onClick={() => startMfa.mutate()}>
                  Set up authenticator app
                </Button>
              )}

              {mfaStatus.data?.enabled && !mfaSetup && (
                <div className="space-y-3 pt-1">
                  <Field
                    label="Current password (required to rotate or disable MFA)"
                    htmlFor="mfa-reauth-pw"
                  >
                    <Input
                      id="mfa-reauth-pw"
                      type="password"
                      autoComplete="current-password"
                      value={mfaReauthPassword}
                      onChange={(e) => setMfaReauthPassword(e.target.value)}
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!mfaReauthPassword || startMfa.isPending}
                      onClick={() => startMfa.mutate()}
                    >
                      Rotate authenticator
                    </Button>
                    {!mfaStatus.data?.mandatory && (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={!mfaReauthPassword || disableMfa.isPending}
                        onClick={() => disableMfa.mutate()}
                      >
                        Disable MFA
                      </Button>
                    )}
                  </div>
                  {mfaStatus.data?.mandatory && (
                    <p className="text-[0.8rem] text-text-muted m-0">
                      Administrator MFA policy is active — you may rotate to a new device, but disabling MFA is blocked.
                    </p>
                  )}
                </div>
              )}

              {mfaSetup && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <LocalQrCode value={mfaSetup.otpauthUri} />
                    <div className="space-y-2 flex-1 min-w-0">
                      <p className="text-[0.875rem] text-text-muted m-0">
                        Scan this local QR code in your authenticator app, or enter the Base32 key manually:
                      </p>
                      <code className="block break-all rounded-[var(--radius-md)] border border-border bg-bg p-3 font-mono text-[0.82rem]">
                        {mfaSetup.secret}
                      </code>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 items-end">
                    <Field label="6-digit code" htmlFor="mfa-confirm-code">
                      <Input
                        id="mfa-confirm-code"
                        inputMode="numeric"
                        maxLength={6}
                        value={mfaCode}
                        onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
                        className="font-mono w-36"
                        placeholder="123456"
                      />
                    </Field>
                    <Button
                      size="sm"
                      disabled={mfaCode.length !== 6 || confirmMfa.isPending}
                      onClick={() => confirmMfa.mutate()}
                    >
                      Confirm MFA
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setMfaSetup(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="font-display text-[1.2rem] font-medium">Change password</h2>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Current password" htmlFor="acc-cur-pw" required>
                <Input
                  id="acc-cur-pw"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </Field>
              <Field label="New password" htmlFor="acc-new-pw" required hint="Minimum 10 characters.">
                <Input
                  id="acc-new-pw"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </Field>
              <Button
                disabled={!currentPassword || newPassword.length < 10 || changePassword.isPending}
                onClick={() => changePassword.mutate()}
              >
                {changePassword.isPending ? "Updating..." : "Update password"}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "sessions" && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Active sessions</h2>
            <Button
              variant="outline"
              size="sm"
              disabled={revokeOthers.isPending}
              onClick={() => revokeOthers.mutate()}
            >
              Sign out other sessions
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {sessionsQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : (sessionsQuery.data?.data.length ?? 0) === 0 ? (
              <EmptyState title="No active sessions found" description="Sign in again to establish a new session." />
            ) : (
              <ul className="divide-y divide-border-subtle list-none p-0 m-0">
                {sessionsQuery.data!.data.map((s) => (
                  <li key={s.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <Laptop className="w-4 h-4 text-text-muted shrink-0 mt-1" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[0.88rem] font-medium text-text truncate flex items-center gap-2 m-0">
                          <span className="truncate">{s.userAgent}</span>
                          {s.isCurrent && <StatusBadge tone="success">Current</StatusBadge>}
                        </p>
                        <p className="text-[0.78rem] text-text-subtle m-0 tabular-nums">
                          Started {new Date(s.createdAt).toLocaleString()} · Expires{" "}
                          {new Date(s.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant={s.isCurrent ? "danger" : "outline"}
                      size="sm"
                      onClick={() => revokeSession.mutate(s.id)}
                    >
                      {s.isCurrent ? "Sign out" : "Revoke"}
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-4 border-t border-border-subtle">
              <Button variant="danger" size="sm" disabled={revokeAll.isPending} onClick={() => revokeAll.mutate()}>
                Revoke all sessions (including this browser)
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "privacy" && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Privacy, data rights &amp; support</h2>
          </CardHeader>
          <CardContent className="space-y-4 text-[0.92rem] text-text-muted leading-relaxed">
            <p className="m-0">
              Scholia uses strictly essential cookies (<code>scholia_session</code> and{" "}
              <code>scholia_csrf</code>) and zero third-party tracking. Institutional retention rules
              may require archiving academic records rather than permanently deleting them.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/contact?category=privacy" className={buttonClasses("outline", "sm")}>
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Request data access or correction
              </Link>
              <Link to="/contact?category=bug" className={buttonClasses("outline", "sm")}>
                Report a problem
              </Link>
              <Link to="/help" className={buttonClasses("ghost", "sm")}>
                Scholia User Guide
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="pt-3 border-t border-border-subtle flex flex-wrap gap-4 text-[0.84rem]">
              <Link to="/privacy" className="text-accent-text hover:underline no-underline">Privacy policy</Link>
              <Link to="/security" className="text-accent-text hover:underline no-underline">Security overview</Link>
              <Link to="/terms" className="text-accent-text hover:underline no-underline">Terms of use</Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
