import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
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
  const { notify } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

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
