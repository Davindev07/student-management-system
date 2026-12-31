import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck, Lock } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, Input, Select } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

type MarkStatus = "present" | "absent" | "late" | "excused";

interface RosterRow {
  _id: string;
  fullName: string;
  rollNo: string;
  hasApprovedLeave: boolean;
}

interface AttendanceSession {
  _id: string;
  date: string;
  periodLabel: string;
  status: string;
  groupId?: { label: string; code: string };
  subjectId?: { name: string; code: string };
  entries: Array<{ studentId: string; status: MarkStatus }>;
}

export function AttendancePage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const { playCue } = usePreferences();
  const queryClient = useQueryClient();
  const canMark = Boolean(user?.roles.some((r) => ["administrator", "hod", "teacher"].includes(r)));

  const [groupId, setGroupId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [periodLabel, setPeriodLabel] = useState("Period 1");
  const [marks, setMarks] = useState<Record<string, MarkStatus>>({});
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  const overview = useQuery({
    queryKey: ["v1", "academics", "overview"],
    queryFn: () =>
      apiV1<{
        years: Array<{ _id: string; label: string }>;
        groups: Array<{ _id: string; label: string; code: string }>;
        subjects: Array<{ _id: string; name: string; code: string }>;
      }>("/academics/overview"),
    enabled: canMark
  });

  const activeGroupId = groupId || overview.data?.groups[0]?._id || "";
  const activeYearId = overview.data?.years[0]?._id || "";

  const roster = useQuery({
    queryKey: ["v1", "attendance", "roster", activeGroupId, date, subjectId],
    queryFn: () =>
      apiV1<{ data: RosterRow[] }>(
        `/attendance/roster?groupId=${activeGroupId}&date=${date}${subjectId ? `&subjectId=${subjectId}` : ""}`
      ),
    enabled: canMark && Boolean(activeGroupId)
  });

  const history = useQuery({
    queryKey: ["v1", "attendance", "history"],
    queryFn: () => apiV1<{ data: AttendanceSession[] }>("/attendance")
  });

  const saveMutation = useMutation({
    mutationFn: (status: "draft" | "submitted") => {
      const entries = (roster.data?.data ?? []).map((st) => ({
        studentId: st._id,
        status: marks[st._id] ?? (st.hasApprovedLeave ? "excused" : "present")
      }));
      return apiV1("/attendance", {
        method: "POST",
        json: {
          academicYearId: activeYearId,
          groupId: activeGroupId,
          ...(subjectId ? { subjectId } : {}),
          date,
          periodLabel,
          status,
          entries
        }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "attendance"] });
      setConfirmSaveOpen(false);
      playCue("confirm");
      notify("Attendance register saved.", "success");
    },
    onError: (err: Error) => {
      playCue("error");
      notify(err.message, "error");
    }
  });

  const markAllPresent = () => {
    const next: Record<string, MarkStatus> = {};
    for (const st of roster.data?.data ?? []) {
      next[st._id] = "present";
    }
    setMarks(next);
    notify("All students set to present. Review and confirm before submitting.", "info");
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Attendance
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Daily homeroom or lecture-wise attendance registers with approved-leave visibility.
          </p>
        </div>
        <HelpLink topic="teacher-attendance" />
      </div>

      {canMark && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Record register</h2>
            <Button variant="outline" size="sm" onClick={markAllPresent} disabled={!roster.data?.data.length}>
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
              Mark all present
            </Button>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Field label="Group / Batch" htmlFor="att-group">
                <Select id="att-group" value={activeGroupId} onChange={(e) => setGroupId(e.target.value)}>
                  {(overview.data?.groups ?? []).map((g) => (
                    <option key={g._id} value={g._id}>{g.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Subject (optional)" htmlFor="att-subj">
                <Select id="att-subj" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                  <option value="">Homeroom / General</option>
                  {(overview.data?.subjects ?? []).map((s) => (
                    <option key={s._id} value={s._id}>{s.code} — {s.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Date" htmlFor="att-date">
                <Input id="att-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Period / Session" htmlFor="att-period">
                <Input id="att-period" value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} />
              </Field>
            </div>

            {roster.isLoading && <Skeleton className="h-32 w-full" />}
            {roster.isError && <ErrorState description="Unable to load roster for this group." onRetry={() => roster.refetch()} />}
            {!roster.isLoading && !roster.isError && (roster.data?.data.length ?? 0) === 0 && (
              <EmptyState title="No enrolled students" description="Assign students to this group before recording attendance." />
            )}

            {(roster.data?.data.length ?? 0) > 0 && (
              <>
                <ul className="divide-y divide-border-subtle border-t border-b border-border list-none p-0 m-0 -mx-5 sm:-mx-6">
                  {roster.data!.data.map((st) => {
                    const current = marks[st._id] ?? (st.hasApprovedLeave ? "excused" : "present");
                    return (
                      <li key={st._id} className="px-5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-text">{st.fullName}</span>
                            <span className="font-mono text-[0.76rem] text-text-muted tabular-nums">{st.rollNo}</span>
                            {st.hasApprovedLeave && <StatusBadge tone="info">Approved leave</StatusBadge>}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Status for ${st.fullName}`}>
                          {(["present", "absent", "late", "excused"] as MarkStatus[]).map((status) => (
                            <button
                              key={status}
                              type="button"
                              aria-pressed={current === status}
                              onClick={() => setMarks((prev) => ({ ...prev, [st._id]: status }))}
                              className={`min-h-[34px] px-3 rounded-[var(--radius-sm)] border text-[0.8rem] font-medium capitalize cursor-pointer transition-colors ${
                                current === status
                                  ? status === "present"
                                    ? "bg-success text-[var(--on-success)] border-transparent"
                                    : status === "absent"
                                      ? "bg-danger text-[var(--on-danger)] border-transparent"
                                      : status === "late"
                                        ? "bg-warning text-[var(--on-warning)] border-transparent"
                                        : "bg-info text-[var(--on-info)] border-transparent"
                                  : "bg-surface text-text-muted border-border hover:bg-surface-alt"
                              }`}
                            >
                              {status}
                            </button>
                          ))}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Button variant="outline" onClick={() => saveMutation.mutate("draft")} disabled={saveMutation.isPending}>
                    Save draft
                  </Button>
                  <Button onClick={() => setConfirmSaveOpen(true)} disabled={saveMutation.isPending}>
                    Submit register
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-display text-[1.2rem] font-medium">Recorded registers</h2>
        </CardHeader>
        {history.isLoading ? (
          <CardContent><Skeleton className="h-32 w-full" /></CardContent>
        ) : (history.data?.data.length ?? 0) === 0 ? (
          <EmptyState title="No attendance registers yet" description="Submitted attendance sessions will appear here." />
        ) : (
          <div className="table-scroll">
            <table className="w-full border-collapse text-left">
              <caption className="visually-hidden">Attendance register history</caption>
              <thead className="bg-surface-alt/70 border-b border-border-subtle">
                <tr>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Date</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Session</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Group</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Entries</th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {history.data!.data.map((s) => (
                  <tr key={s._id}>
                    <td className="px-5 py-3 font-mono text-[0.84rem] tabular-nums">{s.date}</td>
                    <td className="px-5 py-3 text-[0.9rem]">{s.periodLabel}</td>
                    <td className="px-5 py-3 text-[0.9rem] text-text-muted">{s.groupId?.label ?? "—"}</td>
                    <td className="px-5 py-3 text-[0.9rem] tabular-nums">{s.entries.length}</td>
                    <td className="px-5 py-3">
                      <StatusBadge tone={s.status === "locked" ? "accent" : s.status === "submitted" ? "success" : "warning"}>
                        {s.status === "locked" && <Lock className="w-3 h-3" aria-hidden="true" />}
                        {s.status}
                      </StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog
        open={confirmSaveOpen}
        onClose={() => setConfirmSaveOpen(false)}
        title="Confirm attendance submission"
        description={`Submit ${roster.data?.data.length ?? 0} student records for ${date} (${periodLabel})?`}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setConfirmSaveOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate("submitted")}>
              {saveMutation.isPending ? "Submitting..." : "Confirm & submit"}
            </Button>
          </>
        }
      >
        <p className="text-[0.9rem] text-text-muted">
          Cancelled sessions and excused absences are excluded from attendance percentage denominators.
        </p>
      </Dialog>
    </div>
  );
}
