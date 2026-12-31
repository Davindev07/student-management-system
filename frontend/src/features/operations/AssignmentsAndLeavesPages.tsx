import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Field, Input, Select, Textarea } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface AssignmentRow {
  _id: string;
  title: string;
  instructions: string;
  dueDate: string;
  maxMarks: number;
  status: string;
  groupId?: { label: string };
  subjectId?: { name: string; code: string };
}

export function AssignmentsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const isStudent = Boolean(user?.roles.includes("student"));
  const canCreate = Boolean(user?.roles.some((r) => ["administrator", "teacher", "hod"].includes(r)));

  const [submitTarget, setSubmitTarget] = useState<string>("");
  const [submissionText, setSubmissionText] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");

  const list = useQuery({
    queryKey: ["v1", "assignments"],
    queryFn: () => apiV1<{ data: AssignmentRow[] }>("/assignments")
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) =>
      apiV1(`/assignments/${id}/submit`, {
        method: "POST",
        json: { content: submissionText, externalUrl: submissionUrl }
      }),
    onSuccess: () => {
      setSubmitTarget("");
      setSubmissionText("");
      setSubmissionUrl("");
      queryClient.invalidateQueries({ queryKey: ["v1", "assignments"] });
      notify("Submission recorded.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Assignments
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            {canCreate
              ? "Review coursework deadlines and student submissions for your assigned cohorts."
              : "Review active deadlines, submit work, and inspect faculty feedback."}
          </p>
        </div>
        <HelpLink topic="student-assignments" />
      </div>

      {list.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (list.data?.data.length ?? 0) === 0 ? (
        <Card><EmptyState title="No assignments yet" description="Published coursework for your cohorts appears here." /></Card>
      ) : (
        <div className="space-y-4">
          {list.data!.data.map((a) => (
            <Card key={a._id}>
              <CardHeader>
                <div>
                  <h2 className="font-display text-[1.2rem] font-medium">{a.title}</h2>
                  <p className="text-[0.82rem] text-text-muted">
                    {a.subjectId?.name} · {a.groupId?.label} · Due {a.dueDate} · Max {a.maxMarks}
                  </p>
                </div>
                <StatusBadge tone={a.status === "published" ? "success" : "neutral"}>{a.status}</StatusBadge>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-[0.9375rem] text-text leading-relaxed">{a.instructions}</p>

                {isStudent && a.status === "published" && (
                  submitTarget === a._id ? (
                    <div className="space-y-3 pt-3 border-t border-border-subtle">
                      <Field label="Response" htmlFor={`sub-txt-${a._id}`} required>
                        <Textarea id={`sub-txt-${a._id}`} value={submissionText} onChange={(e) => setSubmissionText(e.target.value)} />
                      </Field>
                      <Field label="External link (optional)" htmlFor={`sub-url-${a._id}`}>
                        <Input id={`sub-url-${a._id}`} type="url" placeholder="https://..." value={submissionUrl} onChange={(e) => setSubmissionUrl(e.target.value)} />
                      </Field>
                      <div className="flex gap-2">
                        <Button size="sm" disabled={!submissionText.trim() || submitMutation.isPending} onClick={() => submitMutation.mutate(a._id)}>
                          Submit response
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setSubmitTarget("")}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => setSubmitTarget(a._id)}>
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      Submit work
                    </Button>
                  )
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

interface LeaveRow {
  _id: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reviewerComment?: string;
  studentId?: { _id: string; fullName: string; rollNo: string };
}

export function LeavesPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const canReview = Boolean(user?.roles.some((r) => ["administrator", "hod", "teacher"].includes(r)));
  const canRequest = Boolean(user?.roles.some((r) => ["student", "parent", "administrator"].includes(r)));

  const [studentId, setStudentId] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");

  const students = useQuery({
    queryKey: ["v1", "students", "for-leave"],
    queryFn: () => apiV1<{ data: Array<{ _id: string; fullName: string; rollNo: string }> }>("/students?pageSize=50"),
    enabled: canRequest
  });

  const leaves = useQuery({
    queryKey: ["v1", "leaves"],
    queryFn: () => apiV1<{ data: LeaveRow[] }>("/leaves")
  });

  const createLeave = useMutation({
    mutationFn: () =>
      apiV1("/leaves", {
        method: "POST",
        json: {
          studentId: studentId || students.data?.data[0]?._id,
          startDate,
          endDate,
          reason
        }
      }),
    onSuccess: () => {
      setReason("");
      queryClient.invalidateQueries({ queryKey: ["v1", "leaves"] });
      notify("Leave request submitted.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "reject" | "cancel" }) =>
      apiV1(`/leaves/${id}/decision`, { method: "POST", json: { action } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "leaves"] });
      notify("Leave decision recorded.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Leave &amp; absence
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Approved leave informs attendance registers without silently overwriting past entries.
          </p>
        </div>
        <HelpLink topic="hod-leaves" />
      </div>

      {canRequest && (students.data?.data.length ?? 0) > 0 && (
        <Card>
          <CardHeader><h2 className="font-display text-[1.2rem] font-medium">Request leave</h2></CardHeader>
          <CardContent className="grid sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1.4fr_auto] gap-3 items-end">
            <Field label="Student" htmlFor="lv-st">
              <Select id="lv-st" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                {(students.data?.data ?? []).map((s) => <option key={s._id} value={s._id}>{s.fullName} ({s.rollNo})</option>)}
              </Select>
            </Field>
            <Field label="From" htmlFor="lv-from"><Input id="lv-from" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Field>
            <Field label="To" htmlFor="lv-to"><Input id="lv-to" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
            <Field label="Reason" htmlFor="lv-reason"><Input id="lv-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Brief reason..." /></Field>
            <Button className="sm:col-span-2 lg:col-span-1" disabled={reason.trim().length < 5 || createLeave.isPending} onClick={() => createLeave.mutate()}>
              Submit request
            </Button>
          </CardContent>
        </Card>
      )}

      {leaves.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (leaves.data?.data.length ?? 0) === 0 ? (
        <Card><EmptyState title="No leave requests" description="Submitted requests and approval history will appear here." /></Card>
      ) : (
        <Card className="divide-y divide-border-subtle">
          {leaves.data!.data.map((lv) => (
            <div key={lv._id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-text">{lv.studentId?.fullName ?? "Student"}</span>
                  <span className="font-mono text-[0.78rem] text-text-muted tabular-nums">
                    {lv.startDate} → {lv.endDate}
                  </span>
                  <StatusBadge tone={lv.status === "approved" ? "success" : lv.status === "pending" ? "warning" : "danger"}>
                    {lv.status}
                  </StatusBadge>
                </div>
                <p className="text-[0.9rem] text-text-muted mt-1 m-0">{lv.reason}</p>
              </div>
              {lv.status === "pending" && canReview && (
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" onClick={() => decide.mutate({ id: lv._id, action: "approve" })}>Approve</Button>
                  <Button variant="danger" size="sm" onClick={() => decide.mutate({ id: lv._id, action: "reject" })}>Reject</Button>
                </div>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
