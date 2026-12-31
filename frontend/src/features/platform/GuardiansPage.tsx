import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Card, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface GuardianLinkRow {
  _id: string;
  relationship: string;
  consentStatus: "not_required" | "pending" | "granted" | "revoked";
  status: "active" | "revoked";
  guardianUserId?: { fullName: string; email: string };
  studentId?: { fullName: string; rollNo: string; isAdult?: boolean };
}

export function GuardiansPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const canManage = Boolean(user?.roles.includes("administrator"));

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "guardians"],
    queryFn: () => apiV1<{ data: GuardianLinkRow[] }>("/guardians")
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => apiV1(`/guardians/${id}/revoke`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "guardians"] });
      notify("Guardian access revoked immediately.", "info");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const consentMutation = useMutation({
    mutationFn: ({ id, consentStatus }: { id: string; consentStatus: "granted" | "revoked" }) =>
      apiV1(`/guardians/${id}/consent`, { method: "PATCH", json: { consentStatus } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "guardians"] });
      notify("Consent status updated.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Guardian relationships
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Explicitly verified parent-to-student links with consent gating for adult college students.
          </p>
        </div>
        <HelpLink topic="admin-guardians" />
      </div>

      {isError && <ErrorState description="Unable to load guardian links." onRetry={() => refetch()} />}
      {isLoading && <Skeleton className="h-48 w-full" />}

      {!isLoading && !isError && data && (
        data.data.length === 0 ? (
          <Card>
            <EmptyState
              title="No guardian links recorded"
              description="Links created through the API or administrator tooling appear here with live consent status."
            />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="table-scroll">
              <table className="w-full border-collapse text-left">
                <caption className="visually-hidden">Guardian-to-student authorization links</caption>
                <thead className="bg-surface-alt/70 border-b border-border-subtle">
                  <tr>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Guardian</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Student</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Consent</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Link</th>
                    {canManage && <th scope="col" className="px-5 py-3 text-right text-[0.8rem] font-semibold text-text-muted">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {data.data.map((link) => (
                    <tr key={link._id}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-text">{link.guardianUserId?.fullName ?? "—"}</p>
                        <p className="text-[0.8rem] text-text-muted">{link.guardianUserId?.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-text">{link.studentId?.fullName ?? "—"}</p>
                        <p className="font-mono text-[0.78rem] text-text-muted">{link.studentId?.rollNo}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          tone={
                            link.consentStatus === "granted" || link.consentStatus === "not_required"
                              ? "success"
                              : link.consentStatus === "pending"
                                ? "warning"
                                : "danger"
                          }
                        >
                          {link.consentStatus.replace("_", " ")}
                        </StatusBadge>
                      </td>
                      <td className="px-5 py-3.5 text-[0.875rem]">
                        {link.status === "revoked" ? (
                          <StatusBadge tone="danger">revoked</StatusBadge>
                        ) : (
                          <span className="text-text-muted capitalize">{link.status}</span>
                        )}
                      </td>
                      {canManage && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex justify-end gap-2">
                            {link.status === "active" && link.consentStatus === "pending" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => consentMutation.mutate({ id: link._id, consentStatus: "granted" })}
                              >
                                Grant consent
                              </Button>
                            )}
                            {link.status === "active" && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => revokeMutation.mutate(link._id)}
                              >
                                Revoke
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      )}
    </div>
  );
}
