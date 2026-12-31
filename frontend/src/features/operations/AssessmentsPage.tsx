import { useEffect, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { Button } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface MarkRow {
  studentId: string;
  studentName?: string;
  rollNo?: string;
  marksObtained?: number;
  attendanceState: "present" | "absent" | "not_assessed";
  remark?: string;
}

interface AssessmentRow {
  _id: string;
  title: string;
  assessmentType: string;
  date: string;
  maxMarks: number;
  passingMarks: number;
  status: "draft" | "submitted" | "returned" | "approved" | "published";
  groupId?: { _id?: string; label: string };
  subjectId?: { _id?: string; name: string; code: string };
  marks: MarkRow[];
  correctionHistory?: Array<{ reason: string; correctedAt: string }>;
}

const STATUS_TONE = {
  draft: "neutral",
  submitted: "warning",
  returned: "danger",
  approved: "info",
  published: "success"
} as const;

function AssessmentEditorCard({
  active,
  isReviewer,
  isTeacher,
  isAdmin,
  onDirtyChange
}: {
  active: AssessmentRow;
  isReviewer: boolean;
  isTeacher: boolean;
  isAdmin: boolean;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const { notify } = useToast();
  const { playCue } = usePreferences();
  const queryClient = useQueryClient();

  const [draftMarks, setDraftMarks] = useState<MarkRow[]>(() =>
    active.marks.map((m) => ({ ...m }))
  );
  const [isDirty, setIsDirty] = useState(false);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [correctionReason, setCorrectionReason] = useState("");
  const [showCorrectMode, setShowCorrectMode] = useState(false);

  const markDirty = (next: boolean) => {
    setIsDirty(next);
    onDirtyChange(next);
  };

  // Warn before unloading tab with unsaved marks edits
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const transition = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "submit" | "return" | "approve" | "publish" }) =>
      apiV1(`/assessments/${id}/transition`, { method: "POST", json: { action } }),
    onSuccess: (_d, vars) => {
      markDirty(false);
      queryClient.invalidateQueries({ queryKey: ["v1", "assessments"] });
      playCue("confirm");
      notify(`Assessment moved to "${vars.action}" step.`, "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const saveMarks = useMutation({
    mutationFn: () => {
      const payload = draftMarks.map((m) => ({
        studentId: m.studentId,
        attendanceState: m.attendanceState,
        ...(m.attendanceState === "present" && m.marksObtained !== undefined
          ? { marksObtained: m.marksObtained }
          : {}),
        ...(m.remark ? { remark: m.remark } : {})
      }));
      if (showCorrectMode && active.status === "published") {
        return apiV1(`/assessments/${active._id}/correct`, {
          method: "POST",
          json: { reason: correctionReason.trim(), marks: payload }
        });
      }
      return apiV1(`/assessments/${active._id}/marks`, {
        method: "PUT",
        json: { marks: payload }
      });
    },
    onSuccess: () => {
      markDirty(false);
      setShowCorrectMode(false);
      setCorrectionReason("");
      queryClient.invalidateQueries({ queryKey: ["v1", "assessments"] });
      playCue("confirm");
      notify(
        showCorrectMode ? "Published marks corrected and logged to audit trail." : "Marks saved as draft.",
        "success"
      );
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const canEdit =
    (isTeacher || isAdmin) &&
    (["draft", "returned"].includes(active.status) ||
      (showCorrectMode && isReviewer && active.status === "published"));

  const validateAndUpdateScore = (idx: number, raw: string) => {
    const next = [...draftMarks];
    const row = { ...next[idx] };
    const errs = { ...rowErrors };

    if (raw.trim() === "") {
      row.marksObtained = undefined;
      delete errs[row.studentId];
    } else {
      const parsed = Number(raw);
      if (Number.isNaN(parsed) || parsed < 0) {
        errs[row.studentId] = "Enter a valid non-negative number.";
      } else if (parsed > active.maxMarks) {
        row.marksObtained = parsed;
        errs[row.studentId] = `Cannot exceed max marks (${active.maxMarks}).`;
      } else {
        row.marksObtained = parsed;
        delete errs[row.studentId];
      }
    }
    next[idx] = row;
    setDraftMarks(next);
    setRowErrors(errs);
    markDirty(true);
  };

  // Spreadsheet-style keyboard navigation (Enter / ArrowDown / ArrowUp)
  const handleCellKeyDown = (e: KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key === "ArrowDown" || e.key === "Enter") {
      e.preventDefault();
      document.getElementById(`mark-input-${idx + 1}`)?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      document.getElementById(`mark-input-${idx - 1}`)?.focus();
    }
  };

  // Paste multi-row spreadsheet column values directly starting at the focused row
  const handlePasteColumn = (e: ClipboardEvent<HTMLInputElement>, startIdx: number) => {
    const text = e.clipboardData.getData("text/plain");
    if (!text.includes("\n") && !text.includes("\t")) return;
    e.preventDefault();
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.split("\t")[0].trim())
      .filter((l) => l !== "");
    const next = [...draftMarks];
    const errs = { ...rowErrors };
    lines.forEach((val, offset) => {
      const targetIdx = startIdx + offset;
      if (targetIdx >= next.length) return;
      const num = Number(val);
      const row = { ...next[targetIdx], attendanceState: "present" as const };
      if (!Number.isNaN(num) && num >= 0 && num <= active.maxMarks) {
        row.marksObtained = num;
        delete errs[row.studentId];
      } else {
        errs[row.studentId] = `Pasted value "${val}" is invalid (0–${active.maxMarks}).`;
      }
      next[targetIdx] = row;
    });
    setDraftMarks(next);
    setRowErrors(errs);
    markDirty(true);
    notify(`Applied ${lines.length} pasted value(s). Review before saving.`, "info");
  };

  const hasValidationErrors = Object.keys(rowErrors).length > 0;

  return (
    <div className="lg:col-span-8 flex flex-col min-w-0">
      <CardHeader>
        <div>
          <h2 className="font-display text-[1.25rem] font-medium">{active.title}</h2>
          <p className="text-[0.82rem] text-text-muted m-0">
            {active.groupId?.label} · {active.assessmentType} · Pass {active.passingMarks}/{active.maxMarks}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isDirty && <StatusBadge tone="warning">Unsaved changes</StatusBadge>}
          <StatusBadge tone={STATUS_TONE[active.status]}>{active.status}</StatusBadge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {canEdit && (
          <p className="text-[0.8rem] text-text-subtle m-0">
            Keyboard tips: use Arrow Up/Down or Enter to move between rows. You can paste a column of marks directly from a spreadsheet.
          </p>
        )}

        {showCorrectMode && active.status === "published" && (
          <Field
            label="Correction reason (recorded permanently in audit history)"
            htmlFor="mark-correction-reason"
            required
          >
            <Input
              id="mark-correction-reason"
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="e.g., Rechecking verified Q4 totalling update."
            />
          </Field>
        )}

        {draftMarks.length === 0 ? (
          <p className="text-[0.9rem] text-text-muted">No marks entries loaded for this assessment yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="w-full border-collapse text-left">
              <caption className="visually-hidden">Assessment marks spreadsheet table</caption>
              <thead className="bg-surface-alt/70 border-b border-border-subtle">
                <tr>
                  <th scope="col" className="px-3 py-2.5 text-[0.76rem] uppercase tracking-[0.06em] text-text-muted font-medium">Student</th>
                  <th scope="col" className="px-3 py-2.5 text-[0.76rem] uppercase tracking-[0.06em] text-text-muted font-medium">Roll No</th>
                  <th scope="col" className="px-3 py-2.5 text-[0.76rem] uppercase tracking-[0.06em] text-text-muted font-medium">State</th>
                  <th scope="col" className="px-3 py-2.5 text-[0.76rem] uppercase tracking-[0.06em] text-text-muted font-medium">Marks / {active.maxMarks}</th>
                </tr>
              </thead>
              <tbody>
                {draftMarks.map((m, idx) => (
                  <tr key={m.studentId} className="border-b border-border-subtle last:border-b-0 align-top">
                    <td className="px-3 py-2.5 text-[0.9rem] font-medium text-text">
                      {m.studentName || "Student"}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[0.82rem] text-text-muted whitespace-nowrap">
                      {m.rollNo || "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      {canEdit ? (
                        <select
                          aria-label={`Attendance state for ${m.studentName || "student"}`}
                          value={m.attendanceState}
                          onChange={(e) => {
                            const next = [...draftMarks];
                            next[idx] = {
                              ...next[idx],
                              attendanceState: e.target.value as MarkRow["attendanceState"]
                            };
                            setDraftMarks(next);
                            markDirty(true);
                          }}
                          className="min-h-[34px] rounded-[var(--radius-sm)] border border-border bg-bg px-2 text-[0.84rem] text-text"
                        >
                          <option value="present">present</option>
                          <option value="absent">absent</option>
                          <option value="not_assessed">not assessed</option>
                        </select>
                      ) : (
                        <span className="text-[0.85rem] text-text-muted">{m.attendanceState}</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {canEdit ? (
                        <div>
                          <input
                            id={`mark-input-${idx}`}
                            type="number"
                            inputMode="decimal"
                            min={0}
                            max={active.maxMarks}
                            disabled={m.attendanceState !== "present"}
                            value={m.marksObtained ?? ""}
                            onChange={(e) => validateAndUpdateScore(idx, e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, idx)}
                            onPaste={(e) => handlePasteColumn(e, idx)}
                            aria-label={`Marks for ${m.studentName || "student"}`}
                            aria-invalid={Boolean(rowErrors[m.studentId])}
                            className={`w-24 min-h-[34px] rounded-[var(--radius-sm)] border px-2 font-mono text-[0.88rem] bg-bg text-text ${
                              rowErrors[m.studentId] ? "border-danger" : "border-border"
                            }`}
                          />
                          {rowErrors[m.studentId] && (
                            <p className="text-[0.75rem] text-danger mt-1 mb-0">{rowErrors[m.studentId]}</p>
                          )}
                        </div>
                      ) : (
                        <span className="font-mono text-[0.9rem] tabular-nums">
                          {m.attendanceState === "absent" ? "Absent" : m.marksObtained ?? "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-3 border-t border-border-subtle">
          {canEdit && (
            <Button
              size="sm"
              disabled={
                hasValidationErrors ||
                saveMarks.isPending ||
                (showCorrectMode && correctionReason.trim().length < 5)
              }
              onClick={() => saveMarks.mutate()}
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {showCorrectMode ? "Apply audited correction" : "Save draft marks"}
            </Button>
          )}
          {(isTeacher || isAdmin) && ["draft", "returned"].includes(active.status) && (
            <Button
              size="sm"
              variant="outline"
              disabled={isDirty || transition.isPending}
              onClick={() => transition.mutate({ id: active._id, action: "submit" })}
            >
              Submit for review
            </Button>
          )}
          {isReviewer && active.status === "submitted" && (
            <>
              <Button size="sm" onClick={() => transition.mutate({ id: active._id, action: "approve" })}>
                Approve marks
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => transition.mutate({ id: active._id, action: "return" })}
              >
                Return for correction
              </Button>
            </>
          )}
          {isReviewer && active.status === "approved" && (
            <Button size="sm" onClick={() => transition.mutate({ id: active._id, action: "publish" })}>
              Publish to students &amp; parents
            </Button>
          )}
          {isReviewer && active.status === "published" && !showCorrectMode && (
            <Button size="sm" variant="outline" onClick={() => setShowCorrectMode(true)}>
              Controlled correction
            </Button>
          )}
        </div>

        {(active.correctionHistory?.length ?? 0) > 0 && (
          <div className="pt-3 border-t border-border-subtle text-[0.8rem] text-text-muted space-y-1">
            <p className="font-medium text-text m-0">Correction history</p>
            {active.correctionHistory!.map((h, i) => (
              <p key={i} className="m-0">
                {new Date(h.correctedAt).toLocaleString()} — {h.reason}
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </div>
  );
}

export function AssessmentsPage() {
  const { user } = useAuth();
  const isReviewer = Boolean(user?.roles.some((r) => ["administrator", "hod"].includes(r)));
  const isTeacher = Boolean(user?.roles.includes("teacher"));
  const isAdmin = Boolean(user?.roles.includes("administrator"));
  const [selectedId, setSelectedId] = useState<string>("");
  const [editorDirty, setEditorDirty] = useState(false);

  const list = useQuery({
    queryKey: ["v1", "assessments"],
    queryFn: () => apiV1<{ data: AssessmentRow[] }>("/assessments")
  });

  const active = list.data?.data.find((a) => a._id === selectedId) ?? list.data?.data[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Exams &amp; marks
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Approval workflow: Draft → Submitted → Approved → Published. Unpublished results are strictly hidden from students and parents.
          </p>
        </div>
        <HelpLink topic="teacher-marks" />
      </div>

      {list.isLoading ? (
        <Skeleton className="h-56 w-full" />
      ) : (list.data?.data.length ?? 0) === 0 ? (
        <Card>
          <EmptyState
            title="No visible assessments"
            description="Students and parents see results only after a scoped HOD or administrator publishes them."
          />
        </Card>
      ) : (
        <div className="grid lg:grid-cols-12 gap-0 border border-border rounded-[var(--radius-lg)] bg-surface overflow-hidden">
          <div className="lg:col-span-4 divide-y divide-border-subtle border-b lg:border-b-0 lg:border-r border-border">
            {list.data!.data.map((a) => (
              <button
                key={a._id}
                type="button"
                onClick={() => {
                  if (editorDirty && !window.confirm("Discard unsaved marks edits?")) return;
                  setEditorDirty(false);
                  setSelectedId(a._id);
                }}
                className={`w-full text-left p-4 border-l-2 cursor-pointer transition-colors bg-transparent ${
                  active?._id === a._id ? "border-accent bg-accent-soft/45" : "border-transparent hover:bg-surface-alt/45"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-text">{a.title}</span>
                  <StatusBadge tone={STATUS_TONE[a.status]}>{a.status}</StatusBadge>
                </div>
                <p className="text-[0.82rem] text-text-muted mt-1 m-0">
                  {a.subjectId?.name} · {a.date} · Max {a.maxMarks}
                </p>
              </button>
            ))}
          </div>

          {active && (
            <AssessmentEditorCard
              key={`${active._id}:${active.status}:${active.marks.length}`}
              active={active}
              isReviewer={isReviewer}
              isTeacher={isTeacher}
              isAdmin={isAdmin}
              onDirtyChange={setEditorDirty}
            />
          )}
        </div>
      )}
    </div>
  );
}
