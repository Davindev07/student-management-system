import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Button } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { EmptyState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface AssessmentRow {
  _id: string;
  title: string;
  assessmentType: string;
  date: string;
  maxMarks: number;
  passingMarks: number;
  status: "draft" | "submitted" | "returned" | "approved" | "published";
  groupId?: { label: string };
  subjectId?: { name: string; code: string };
  marks: Array<{ studentId: string; marksObtained?: number; attendanceState: string }>;
}

const STATUS_TONE = {
  draft: "neutral",
  submitted: "warning",
  returned: "danger",
  approved: "info",
  published: "success"
} as const;

export function AssessmentsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const { playCue } = usePreferences();
  const queryClient = useQueryClient();
  const isReviewer = Boolean(user?.roles.some((r) => ["administrator", "hod"].includes(r)));
  const isTeacher = Boolean(user?.roles.includes("teacher"));
  const [selectedId, setSelectedId] = useState<string>("");

  const list = useQuery({
    queryKey: ["v1", "assessments"],
    queryFn: () => apiV1<{ data: AssessmentRow[] }>("/assessments")
  });

  const transition = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "submit" | "return" | "approve" | "publish" }) =>
      apiV1(`/assessments/${id}/transition`, { method: "POST", json: { action } }),
    onSuccess: (_d, vars) => {
      queryClient.invalidateQueries({ queryKey: ["v1", "assessments"] });
      playCue("confirm");
      notify(`Assessment moved to "${vars.action}" step.`, "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const active = list.data?.data.find((a) => a._id === selectedId) ?? list.data?.data[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
          Exams &amp; marks
        </h1>
        <p className="text-[0.95rem] text-text-muted mt-1">
          Structured approval flow: Draft → Submitted → Approved → Published. Unpublished results are never exposed to students or parents.
        </p>
      </div>

      {list.isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : (list.data?.data.length ?? 0) === 0 ? (
        <Card>
          <EmptyState
            title="No visible assessments"
            description="Students and parents see results only after an HOD or administrator publishes them."
          />
        </Card>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-2.5">
            {list.data!.data.map((a) => (
              <button
                key={a._id}
                type="button"
                onClick={() => setSelectedId(a._id)}
                className={`w-full text-left rounded-[var(--radius-lg)] border p-4 cursor-pointer transition-colors ${
                  active?._id === a._id ? "border-accent bg-accent-soft/40" : "border-border bg-surface hover:bg-surface-alt/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-text">{a.title}</span>
                  <StatusBadge tone={STATUS_TONE[a.status]}>{a.status}</StatusBadge>
                </div>
                <p className="text-[0.82rem] text-text-muted mt-1">
                  {a.subjectId?.name} · {a.date} · Max {a.maxMarks}
                </p>
              </button>
            ))}
          </div>

          {active && (
            <Card className="lg:col-span-7">
              <CardHeader>
                <div>
                  <h2 className="font-display text-[1.25rem] font-medium">{active.title}</h2>
                  <p className="text-[0.82rem] text-text-muted">
                    {active.groupId?.label} · {active.assessmentType} · Pass {active.passingMarks}/{active.maxMarks}
                  </p>
                </div>
                <StatusBadge tone={STATUS_TONE[active.status]}>{active.status}</StatusBadge>
              </CardHeader>
              <CardContent className="space-y-4">
                {active.marks.length === 0 ? (
                  <p className="text-[0.9rem] text-text-muted">No marks entered yet for this assessment.</p>
                ) : (
                  <div className="table-scroll">
                    <table className="w-full border-collapse text-left">
                      <caption className="visually-hidden">Assessment marks table</caption>
                      <thead className="bg-surface-alt/70 border-b border-border-subtle">
                        <tr>
                          <th scope="col" className="px-4 py-2.5 text-[0.8rem] font-semibold text-text-muted">Student</th>
                          <th scope="col" className="px-4 py-2.5 text-[0.8rem] font-semibold text-text-muted">State</th>
                          <th scope="col" className="px-4 py-2.5 text-right text-[0.8rem] font-semibold text-text-muted">Marks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {active.marks.map((m) => (
                          <tr key={m.studentId}>
                            <td className="px-4 py-2.5 font-mono text-[0.8rem] text-text-muted">{m.studentId.slice(-6)}</td>
                            <td className="px-4 py-2.5 capitalize text-[0.86rem]">{m.attendanceState.replace("_", " ")}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">
                              {m.marksObtained ?? "—"} / {active.maxMarks}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-3 border-t border-border-subtle">
                  {(isTeacher || isReviewer) && ["draft", "returned"].includes(active.status) && (
                    <Button size="sm" onClick={() => transition.mutate({ id: active._id, action: "submit" })}>
                      Submit for review
                    </Button>
                  )}
                  {isReviewer && active.status === "submitted" && (
                    <>
                      <Button size="sm" onClick={() => transition.mutate({ id: active._id, action: "approve" })}>
                        Approve marks
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => transition.mutate({ id: active._id, action: "return" })}>
                        Return for correction
                      </Button>
                    </>
                  )}
                  {isReviewer && active.status === "approved" && (
                    <Button size="sm" onClick={() => transition.mutate({ id: active._id, action: "publish" })}>
                      Publish to families
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
