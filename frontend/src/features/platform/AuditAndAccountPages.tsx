import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Button } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { EmptyState, Skeleton } from "../../components/ui/Feedback";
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

export function AuditPage() {
  const query = useQuery({
    queryKey: ["v1", "audit"],
    queryFn: () => apiV1<{ data: AuditEvent[] }>("/audit?limit=60")
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
          Audit log
        </h1>
        <p className="text-[0.95rem] text-text-muted mt-1">
          Append-only, redacted security and administrative history. Passwords, tokens, and secrets are never logged.
        </p>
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
    QRCode.toDataURL(value, { width: 176, margin: 1, color: { dark: "#29241D", light: "#FFFFFF" } })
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
  const { user, logout, refreshSession } = useAuth();
  const { soundEnabled, setSoundEnabled, playCue } = usePreferences();
  const { notify } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [mfaReauthPassword, setMfaReauthPassword] = useState("");
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const mfaStatus = useQuery({
    queryKey: ["v1", "mfa", "status"],
    queryFn: () =>
      apiV1<{ enabled: boolean; mandatory?: boolean; enrollmentRequired?: boolean }>("/auth/mfa/status")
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
      playCue("confirm");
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
      playCue("notice");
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
      playCue("confirm");
      notify("Password updated and other active sessions revoked.", "success");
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
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
          Account &amp; sessions
        </h1>
        <p className="text-[0.95rem] text-text-muted mt-1">
          Signed in as {user?.email} ({user?.roles.join(", ")}).
        </p>
      </div>

      {(user?.mfaEnrollmentRequired || mfaStatus.data?.enrollmentRequired) && (
        <div
          role="alert"
          className="rounded-[var(--radius-lg)] border border-warning/40 bg-warning-soft p-4 text-[0.9rem] text-warning"
        >
          <strong>Administrator MFA required:</strong> Enroll an authenticator app below to unlock institutional workspaces.
        </div>
      )}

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

      <Card>
        <CardHeader>
          <h2 className="font-display text-[1.2rem] font-medium">Preferences</h2>
        </CardHeader>
        <CardContent>
          <label className="flex items-start gap-2.5 text-[0.9rem] text-text cursor-pointer">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => {
                setSoundEnabled(e.target.checked);
                if (e.target.checked) playCue("confirm");
              }}
              className="mt-1 accent-[var(--accent)]"
            />
            <span>Enable subtle synthesized confirmation sounds (off by default; visual feedback is always shown).</span>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-display text-[1.2rem] font-medium">Session security</h2>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-[0.9rem] text-text-muted leading-relaxed">
            Revoke every active session associated with your account, including this browser tab.
          </p>
          <Button variant="danger" disabled={revokeAll.isPending} onClick={() => revokeAll.mutate()}>
            Revoke all sessions
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
