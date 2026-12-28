import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Plus, Search } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { PLATFORM_ROLES, type PlatformRole } from "../../types/academic";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, Input, Select } from "../../components/ui/FormControls";
import { Card, CardContent, StatusBadge } from "../../components/ui/Surface";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface UserItem {
  _id: string;
  email: string;
  fullName: string;
  roles: PlatformRole[];
  status: "active" | "inactive";
  mustChangePassword: boolean;
}

export function UsersPage() {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [resetResult, setResetResult] = useState<{ email: string; token: string; expiresAt: string } | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<PlatformRole>("teacher");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "users", search, roleFilter],
    queryFn: () => {
      const qs = new URLSearchParams({ page: "1", pageSize: "50" });
      if (search.trim()) qs.set("search", search.trim());
      if (roleFilter) qs.set("role", roleFilter);
      return apiV1<{ data: UserItem[]; pagination: { totalItems: number } }>(`/users?${qs}`);
    }
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiV1("/users", {
        method: "POST",
        json: { fullName, email, password, roles: [role] }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "users"] });
      notify("Account provisioned.", "success");
      setCreateOpen(false);
      setFullName("");
      setEmail("");
      setPassword("");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "active" | "inactive" }) =>
      apiV1(`/users/${id}`, { method: "PATCH", json: { status } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "users"] });
      notify("Account status updated (active sessions revoked if deactivated).", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const resetTokenMutation = useMutation({
    mutationFn: (u: UserItem) =>
      apiV1<{ resetToken: string; expiresAt: string }>(`/auth/admin/reset-token/${u._id}`, {
        method: "POST"
      }).then((res) => ({ email: u.email, token: res.resetToken, expiresAt: res.expiresAt })),
    onSuccess: (res) => {
      setResetResult(res);
      notify("Single-use reset token issued.", "info");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Users &amp; roles
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Administrator-controlled provisioning, status management, and assisted password recovery.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Create account
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <label htmlFor="user-search" className="visually-hidden">Search users</label>
          <Search className="w-4 h-4 text-text-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <Input
            id="user-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or email..."
            className="pl-10"
          />
        </div>
        <Select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="w-auto min-w-[180px]"
        >
          <option value="">All roles</option>
          {PLATFORM_ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </Select>
      </div>

      {isError && <ErrorState description="Could not load users." onRetry={() => refetch()} />}
      {isLoading && <Skeleton className="h-56 w-full" />}

      {!isLoading && !isError && data && (
        <Card className="overflow-hidden">
          <div className="table-scroll">
            <table className="w-full border-collapse text-left">
              <caption className="visually-hidden">Institution user accounts</caption>
              <thead className="bg-surface-alt/70 border-b border-border-subtle">
                <tr>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">User</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Roles</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Status</th>
                  <th scope="col" className="px-5 py-3 text-right text-[0.8rem] font-semibold text-text-muted">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.data.map((u) => (
                  <tr key={u._id} className="hover:bg-surface-alt/30">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-text">{u.fullName}</p>
                      <p className="text-[0.82rem] text-text-muted">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge tone="accent">{u.roles.join(", ")}</StatusBadge>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge tone={u.status === "active" ? "success" : "danger"}>
                        {u.status}
                      </StatusBadge>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => resetTokenMutation.mutate(u)}
                        >
                          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                          Reset token
                        </Button>
                        <Button
                          variant={u.status === "active" ? "danger" : "outline"}
                          size="sm"
                          onClick={() =>
                            statusMutation.mutate({
                              id: u._id,
                              status: u.status === "active" ? "inactive" : "active"
                            })
                          }
                        >
                          {u.status === "active" ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Provision user account"
        description="New accounts must change their temporary password after signing in."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={createMutation.isPending} onClick={() => createMutation.mutate()}>
              {createMutation.isPending ? "Creating..." : "Create user"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name" htmlFor="new-user-name" required>
            <Input id="new-user-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="new-user-email" required>
            <Input id="new-user-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Role" htmlFor="new-user-role" required>
            <Select id="new-user-role" value={role} onChange={(e) => setRole(e.target.value as PlatformRole)}>
              {PLATFORM_ROLES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Temporary password" htmlFor="new-user-pw" required hint="Minimum 10 characters.">
            <Input id="new-user-pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(resetResult)}
        onClose={() => setResetResult(null)}
        title="Single-use password reset token"
        description="Deliver this token privately to the user. It is shown once and never logged."
        footer={<Button size="sm" onClick={() => setResetResult(null)}>Close</Button>}
      >
        {resetResult && (
          <CardContent className="p-0 space-y-2">
            <p className="text-[0.875rem] text-text-muted">Account: {resetResult.email}</p>
            <code className="block break-all rounded-[var(--radius-md)] border border-border bg-bg p-3 text-[0.82rem] font-mono">
              {resetResult.token}
            </code>
            <p className="text-[0.8rem] text-text-subtle">
              Expires: {new Date(resetResult.expiresAt).toLocaleString()}
            </p>
          </CardContent>
        )}
      </Dialog>
    </div>
  );
}
