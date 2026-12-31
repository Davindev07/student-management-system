import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, KeyRound, MailPlus, Plus, RefreshCw, Search, ShieldX } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { PLATFORM_ROLES, type PlatformRole } from "../../types/academic";
import { usePreferences } from "../../context/PreferencesContext";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, Input, Select } from "../../components/ui/FormControls";
import { Card, CardContent, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { Tabs } from "../../components/ui/Tabs";
import { useToast } from "../../components/ui/Toast";

interface UserItem {
  _id: string;
  email: string;
  fullName: string;
  roles: PlatformRole[];
  status: "active" | "inactive";
  mustChangePassword: boolean;
}

interface InvitationItem {
  _id: string;
  email: string;
  fullName: string;
  roles: PlatformRole[];
  status: "pending" | "accepted" | "revoked" | "expired";
  expiresAt: string;
  createdAt: string;
}

type UsersTab = "accounts" | "invitations";

export function UsersPage() {
  const { notify } = useToast();
  const { playCue } = usePreferences();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<UsersTab>("accounts");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [resetResult, setResetResult] = useState<{ email: string; token: string; expiresAt: string } | null>(null);
  const [inviteResult, setInviteResult] = useState<{ email: string; token: string; expiresAt: string } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<PlatformRole>("teacher");

  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<PlatformRole>("teacher");
  const [invHours, setInvHours] = useState("72");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "users", search, roleFilter],
    queryFn: () => {
      const qs = new URLSearchParams({ page: "1", pageSize: "50" });
      if (search.trim()) qs.set("search", search.trim());
      if (roleFilter) qs.set("role", roleFilter);
      return apiV1<{ data: UserItem[]; pagination: { totalItems: number } }>(`/users?${qs}`);
    }
  });

  const invitationsQuery = useQuery({
    queryKey: ["v1", "invitations"],
    queryFn: () => apiV1<{ data: InvitationItem[] }>("/invitations"),
    enabled: tab === "invitations"
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiV1("/users", {
        method: "POST",
        json: { fullName, email, password, roles: [role] }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "users"] });
      playCue("confirm");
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

  const createInviteMutation = useMutation({
    mutationFn: () =>
      apiV1<{ invitation: InvitationItem; inviteToken: string; expiresAt: string }>("/invitations", {
        method: "POST",
        json: {
          fullName: invName,
          email: invEmail,
          roles: [invRole],
          expiresInHours: Number(invHours) || 72
        }
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["v1", "invitations"] });
      setInviteOpen(false);
      setInvName("");
      setInvEmail("");
      setInviteResult({ email: res.invitation.email, token: res.inviteToken, expiresAt: res.expiresAt });
      playCue("confirm");
      notify("Single-use invitation created.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const regenerateInviteMutation = useMutation({
    mutationFn: (inv: InvitationItem) =>
      apiV1<{ invitation: InvitationItem; inviteToken: string; expiresAt: string }>(
        `/invitations/${inv._id}/regenerate`,
        { method: "POST" }
      ),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["v1", "invitations"] });
      setInviteResult({ email: res.invitation.email, token: res.inviteToken, expiresAt: res.expiresAt });
      notify("Invitation token regenerated; previous link is invalid.", "info");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const revokeInviteMutation = useMutation({
    mutationFn: (id: string) => apiV1(`/invitations/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "invitations"] });
      notify("Invitation revoked.", "info");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const inviteLink = inviteResult
    ? `${window.location.origin}/register?token=${encodeURIComponent(inviteResult.token)}`
    : "";

  const copyInviteLink = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopiedInvite(true);
      playCue("copy");
      window.setTimeout(() => setCopiedInvite(false), 2400);
    } catch {
      setCopiedInvite(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Users, roles &amp; invitations
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Administrator-controlled provisioning, single-use onboarding invitations, and assisted recovery.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HelpLink topic="admin-users-invites" />
          <Button variant="outline" onClick={() => setInviteOpen(true)}>
            <MailPlus className="w-4 h-4" aria-hidden="true" />
            Invite user
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Create account
          </Button>
        </div>
      </div>

      <Tabs<UsersTab>
        ariaLabel="Users management view"
        value={tab}
        onChange={setTab}
        options={[
          { id: "accounts", label: "Active accounts" },
          { id: "invitations", label: "Invitations" }
        ]}
      />

      {tab === "accounts" ? (
        <>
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
                          <span className="text-[0.875rem] font-medium text-text">
                            {u.roles
                              .map((r) => PLATFORM_ROLES.find((p) => p.id === r)?.label ?? r)
                              .join(", ")}
                          </span>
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
        </>
      ) : (
        <Card className="overflow-hidden">
          {invitationsQuery.isLoading ? (
            <div className="p-6"><Skeleton className="h-44 w-full" /></div>
          ) : invitationsQuery.isError ? (
            <ErrorState description="Could not load invitations." onRetry={() => invitationsQuery.refetch()} />
          ) : (invitationsQuery.data?.data.length ?? 0) === 0 ? (
            <EmptyState
              title="No invitations yet"
              description="Issue a single-use invitation link to onboard staff, students, or guardians privately."
            />
          ) : (
            <div className="table-scroll">
              <table className="w-full border-collapse text-left">
                <caption className="visually-hidden">Account invitations</caption>
                <thead className="bg-surface-alt/70 border-b border-border-subtle">
                  <tr>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Recipient</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Role</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Status</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Expires</th>
                    <th scope="col" className="px-5 py-3 text-right text-[0.8rem] font-semibold text-text-muted">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {invitationsQuery.data!.data.map((inv) => (
                    <tr key={inv._id} className="hover:bg-surface-alt/30">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-text">{inv.fullName}</p>
                        <p className="text-[0.82rem] text-text-muted">{inv.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="text-[0.875rem] font-medium text-text">
                          {inv.roles
                            .map((r) => PLATFORM_ROLES.find((p) => p.id === r)?.label ?? r)
                            .join(", ")}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          tone={
                            inv.status === "accepted"
                              ? "success"
                              : inv.status === "pending"
                                ? "info"
                                : "warning"
                          }
                        >
                          {inv.status}
                        </StatusBadge>
                      </td>
                      <td className="px-5 py-3.5 text-[0.82rem] text-text-muted tabular-nums">
                        {new Date(inv.expiresAt).toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5">
                        {inv.status === "pending" && (
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => regenerateInviteMutation.mutate(inv)}
                            >
                              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                              Regenerate
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => revokeInviteMutation.mutate(inv._id)}
                            >
                              <ShieldX className="w-3.5 h-3.5" aria-hidden="true" />
                              Revoke
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Create account modal */}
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

      {/* Issue single-use invitation modal */}
      <Dialog
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Issue single-use invitation"
        description="Tokens are hashed at rest and shown once so you can share the link privately."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={createInviteMutation.isPending} onClick={() => createInviteMutation.mutate()}>
              {createInviteMutation.isPending ? "Issuing..." : "Generate invite link"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name" htmlFor="inv-name" required>
            <Input id="inv-name" value={invName} onChange={(e) => setInvName(e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="inv-email" required>
            <Input id="inv-email" type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} />
          </Field>
          <Field label="Assigned role" htmlFor="inv-role" required hint="Enforced strictly on the server upon redemption.">
            <Select id="inv-role" value={invRole} onChange={(e) => setInvRole(e.target.value as PlatformRole)}>
              {PLATFORM_ROLES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Expiry window" htmlFor="inv-hours">
            <Select id="inv-hours" value={invHours} onChange={(e) => setInvHours(e.target.value)}>
              <option value="24">24 hours</option>
              <option value="72">72 hours (default)</option>
              <option value="168">7 days (maximum)</option>
            </Select>
          </Field>
        </div>
      </Dialog>

      {/* One-time invite link display */}
      <Dialog
        open={Boolean(inviteResult)}
        onClose={() => {
          setInviteResult(null);
          setCopiedInvite(false);
        }}
        title="Single-use invitation link"
        description="Share privately with the recipient. Only its SHA-256 hash is stored on the server."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => void copyInviteLink()}>
              {copiedInvite ? <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
              {copiedInvite ? "Link copied" : "Copy link"}
            </Button>
            <Button size="sm" onClick={() => setInviteResult(null)}>Done</Button>
          </>
        }
      >
        {inviteResult && (
          <CardContent className="p-0 space-y-2.5">
            <p className="text-[0.875rem] text-text-muted m-0">Recipient: {inviteResult.email}</p>
            <code className="block break-all rounded-[var(--radius-md)] border border-border bg-bg p-3 text-[0.78rem] font-mono">
              {inviteLink}
            </code>
            <p className="text-[0.8rem] text-text-subtle m-0">
              Expires: {new Date(inviteResult.expiresAt).toLocaleString()}
            </p>
          </CardContent>
        )}
      </Dialog>

      {/* One-time password reset token modal */}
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
