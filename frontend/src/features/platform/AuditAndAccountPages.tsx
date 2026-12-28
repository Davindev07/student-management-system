import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Button } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface AuditRow {
  _id: string;
  action: string;
  resourceType: string;
  outcome: "success" | "denied" | "failure";
  actorRoles: string[];
  createdAt: string;
}

export function AuditPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "audit"],
    queryFn: () => apiV1<{ data: AuditRow[] }>("/audit?pageSize=40")
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
          Audit log
        </h1>
        <p className="text-[0.95rem] text-text-muted mt-1">
          Append-only record of administrative and security-sensitive events. Sensitive fields are redacted.
        </p>
      </div>

      {isError && <ErrorState description="Unable to load audit log." onRetry={() => refetch()} />}
      {isLoading && <Skeleton className="h-56 w-full" />}

      {!isLoading && !isError && data && (
        <Card className="overflow-hidden">
          <div className="table-scroll">
            <table className="w-full border-collapse text-left">
              <caption className="visually-hidden">Security audit log entries</caption>
              <thead className="bg-surface-alt/70 border-b border-border-subtle">
                <tr>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Action</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Resource</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Roles</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Outcome</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.data.map((row) => (
                  <tr key={row._id}>
                    <td className="px-5 py-3 font-mono text-[0.82rem] text-text">{row.action}</td>
                    <td className="px-5 py-3 text-[0.86rem] text-text-muted">{row.resourceType}</td>
                    <td className="px-5 py-3 text-[0.82rem] text-text-muted">{row.actorRoles.join(", ") || "—"}</td>
                    <td className="px-5 py-3">
                      <StatusBadge tone={row.outcome === "success" ? "success" : "danger"}>
                        {row.outcome}
                      </StatusBadge>
                    </td>
                    <td className="px-5 py-3 text-[0.82rem] text-text-subtle tabular-nums whitespace-nowrap">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export function AccountPage() {
  const { user, logout, refreshSession } = useAuth();
  const { soundEnabled, setSoundEnabled, playCue } = usePreferences();
  const { notify } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const mfaStatus = useQuery({
    queryKey: ["v1", "mfa", "status"],
    queryFn: () => apiV1<{ enabled: boolean }>("/auth/mfa/status")
  });

  const startMfa = useMutation({
    mutationFn: () => apiV1<{ secret: string; otpauthUri: string }>("/auth/mfa/setup", { method: "POST" }),
    onSuccess: (res) => setMfaSetup(res),
    onError: (err: Error) => notify(err.message, "error")
  });

  const confirmMfa = useMutation({
    mutationFn: () => apiV1<{ enabled: boolean; recoveryCodes: string[] }>("/auth/mfa/confirm", { method: "POST", json: { code: mfaCode } }),
    onSuccess: (res) => {
      setMfaSetup(null);
      setMfaCode("");
      setRecoveryCodes(res.recoveryCodes);
      void mfaStatus.refetch();
      playCue("confirm");
      notify("Two-factor authentication enabled.", "success");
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
          <h2 className="font-display text-[1.2rem] font-medium">Two-factor authentication (TOTP)</h2>
          <StatusBadge tone={mfaStatus.data?.enabled ? "success" : "warning"}>
            {mfaStatus.data?.enabled ? "Enabled" : "Not enabled"}
          </StatusBadge>
        </CardHeader>
        <CardContent className="space-y-4">
          {recoveryCodes && (
            <div className="rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft p-4 space-y-2">
              <p className="font-medium text-[0.9rem] text-warning">Save these one-time recovery codes now</p>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[0.8rem]">
                {recoveryCodes.map((c) => <span key={c}>{c}</span>)}
              </div>
            </div>
          )}
          {!mfaStatus.data?.enabled && !mfaSetup && (
            <Button variant="outline" size="sm" onClick={() => startMfa.mutate()}>
              Set up authenticator app
            </Button>
          )}
          {mfaSetup && (
            <div className="space-y-3">
              <p className="text-[0.875rem] text-text-muted">Add this Base32 key to your authenticator app:</p>
              <code className="block break-all rounded-[var(--radius-md)] border border-border bg-bg p-3 font-mono text-[0.82rem]">
                {mfaSetup.secret}
              </code>
              <div className="flex flex-wrap gap-2 items-end">
                <Field label="6-digit code" htmlFor="mfa-confirm-code">
                  <Input id="mfa-confirm-code" value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} className="font-mono w-36" placeholder="123456" />
                </Field>
                <Button size="sm" disabled={mfaCode.length !== 6 || confirmMfa.isPending} onClick={() => confirmMfa.mutate()}>
                  Confirm MFA
                </Button>
              </div>
            </div>
          )}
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
