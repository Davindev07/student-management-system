import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileBarChart2,
  Users
} from "lucide-react";
import { HorizontalBarChart, SparklineTrend } from "../../components/ui/Charts";
import { buttonClasses } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { EmptyState } from "../../components/ui/Feedback";

/* eslint-disable @typescript-eslint/no-explicit-any */
function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function MetricTile({
  label,
  value,
  sub
}: {
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <div className="density-pad py-4 px-4 sm:px-5 bg-surface">
      <p className="text-[0.76rem] font-medium text-text-muted m-0">{label}</p>
      <p className="font-display text-[1.9rem] font-medium leading-tight text-text tabular-nums mt-1 m-0">
        {value}
      </p>
      {sub && <p className="text-[0.78rem] text-text-subtle mt-1 m-0">{sub}</p>}
    </div>
  );
}

export function AdminDashboard({ data }: { data: any }) {
  const t = data.totals;
  const completedTasks = data.setupTasks.filter((s: any) => s.done).length;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border-subtle rounded-[var(--radius-lg)] border border-border overflow-hidden">
        <MetricTile label="Active students" value={t.activeStudents} sub={`${t.archivedStudents} archived`} />
        <MetricTile label="Active faculty" value={t.activeFaculty} sub={`${t.activeUsers} active accounts`} />
        <MetricTile label="Classes / batches" value={t.activeGroups} sub={`${t.subjectsCount} subjects`} />
        <MetricTile
          label="Attendance rate"
          value={data.attendanceOverall.percentage === null ? "No data" : `${data.attendanceOverall.percentage}%`}
          sub={`${data.attendanceOverall.totalRecorded} entries recorded`}
        />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <div>
              <h2 className="font-display text-[1.2rem] font-medium">Student distribution by cohort</h2>
              <p className="text-[0.82rem] text-text-muted">Active enrolled profiles grouped by class or batch</p>
            </div>
            <Link to="/platform/reports" className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline inline-flex items-center gap-1">
              Reports <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              data={data.groupDistribution.map((g: any) => ({
                label: g.label,
                value: g.count,
                meta: "students"
              }))}
              unit=""
              maxValue={Math.max(1, ...data.groupDistribution.map((g: any) => g.count))}
              emptyLabel="No active student cohorts yet."
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <div>
              <h2 className="font-display text-[1.2rem] font-medium">Setup checklist</h2>
              <p className="text-[0.82rem] text-text-muted tabular-nums">
                {completedTasks} of {data.setupTasks.length} foundations ready
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 list-none p-0 m-0">
              {data.setupTasks.map((task: any) => (
                <li key={task.label} className="flex items-center justify-between gap-2 text-[0.875rem]">
                  <span className="inline-flex items-center gap-2 min-w-0">
                    {task.done ? (
                      <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="w-4 h-4 text-warning shrink-0" aria-hidden="true" />
                    )}
                    <span className={task.done ? "text-text" : "text-text-muted"}>{task.label}</span>
                  </span>
                  <Link to={task.href} className="text-[0.78rem] font-medium text-accent-text no-underline hover:underline shrink-0">
                    {task.done ? "View" : "Set up"}
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Recent administrative activity</h2>
            <Link to="/platform/audit" className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline">
              Full audit log
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentAudit.length === 0 ? (
              <div className="p-6 text-[0.875rem] text-text-muted">No recent audit events recorded.</div>
            ) : (
              <div className="table-scroll">
                <table className="w-full border-collapse text-left text-[0.85rem]">
                  <thead className="bg-surface-alt/60 border-b border-border-subtle">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 text-[0.75rem] uppercase tracking-[0.06em] text-text-muted font-medium">Action</th>
                      <th scope="col" className="px-4 py-2.5 text-[0.75rem] uppercase tracking-[0.06em] text-text-muted font-medium">Outcome</th>
                      <th scope="col" className="px-4 py-2.5 text-[0.75rem] uppercase tracking-[0.06em] text-text-muted font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentAudit.map((ev: any) => (
                      <tr key={ev.id} className="border-b border-border-subtle last:border-b-0">
                        <td className="px-4 py-2.5 font-mono text-[0.8rem] text-text">{ev.action}</td>
                        <td className="px-4 py-2.5">
                          <StatusBadge tone={ev.outcome === "success" ? "success" : "warning"}>{ev.outcome}</StatusBadge>
                        </td>
                        <td className="px-4 py-2.5 text-text-muted tabular-nums">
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

        <Card className="lg:col-span-4 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Pending queue &amp; actions</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <dl className="divide-y divide-border-subtle m-0">
              <div className="py-2 flex justify-between items-baseline text-[0.9rem]">
                <dt className="text-text-muted">Marks awaiting review</dt>
                <dd className={`font-mono font-semibold tabular-nums m-0 ${t.pendingApprovals > 0 ? "text-warning" : "text-text"}`}>{t.pendingApprovals}</dd>
              </div>
              <div className="py-2 flex justify-between items-baseline text-[0.9rem]">
                <dt className="text-text-muted">Pending leave requests</dt>
                <dd className={`font-mono font-semibold tabular-nums m-0 ${t.pendingLeaves > 0 ? "text-warning" : "text-text"}`}>{t.pendingLeaves}</dd>
              </div>
              <div className="py-2 flex justify-between items-baseline text-[0.9rem]">
                <dt className="text-text-muted">Guardian links active</dt>
                <dd className="font-mono font-semibold tabular-nums text-accent-text m-0">{t.activeGuardianLinks}</dd>
              </div>
            </dl>
            <div className="pt-3 border-t border-border-subtle flex flex-wrap gap-2">
              <Link to="/platform/users" className={buttonClasses("primary", "sm")}>Manage users</Link>
              <Link to="/platform/institution" className={buttonClasses("outline", "sm")}>Institution</Link>
              <Link to="/platform/reports" className={buttonClasses("outline", "sm")}>
                <FileBarChart2 className="w-3.5 h-3.5" aria-hidden="true" /> Reports
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function PrincipalDashboard({ data }: { data: any }) {
  const t = data.totals;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border-subtle rounded-[var(--radius-lg)] border border-border overflow-hidden">
        <MetricTile
          label="Campus attendance"
          value={data.attendanceOverall.percentage === null ? "No data" : `${data.attendanceOverall.percentage}%`}
          sub={`${data.attendanceOverall.totalRecorded} recorded entries`}
        />
        <MetricTile label="Published exams" value={`${t.publishedAssessments} / ${t.totalAssessments}`} sub="Only published used in metrics" />
        <MetricTile label="Active students" value={t.activeStudents} sub={`${t.activeFaculty} faculty across ${t.activeGroups} cohorts`} />
        <MetricTile label="Leave pending" value={data.leaveSummary.pending} sub={`${data.leaveSummary.approved} approved total`} />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <div>
              <h2 className="font-display text-[1.2rem] font-medium">Attendance trend (recent sessions)</h2>
              <p className="text-[0.82rem] text-text-muted">Excludes cancelled registers and excused absences</p>
            </div>
          </CardHeader>
          <CardContent>
            <SparklineTrend
              points={data.attendanceTrend.map((d: any) => ({ date: d.date, value: d.percentage }))}
              ariaLabel="Campus attendance trend line chart"
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Published performance by cohort</h2>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              data={data.performanceByGroup.map((g: any) => ({
                label: g.groupLabel,
                value: g.averagePercentage,
                meta: `${g.assessmentCount} exam${g.assessmentCount === 1 ? "" : "s"}`
              }))}
              tone="bronze"
              emptyLabel="No published exam results yet. Drafts are excluded."
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Cohort attendance comparison</h2>
            <Link to="/platform/reports" className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline">
              Export report
            </Link>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              data={data.attendanceByGroup.map((g: any) => ({
                label: g.groupLabel,
                value: g.percentage,
                meta: `${g.sessionCount} sessions`
              }))}
              emptyLabel="No attendance sessions recorded yet."
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Support indicators &amp; notices</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.supportIndicators.length > 0 ? (
              <div className="rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft p-3 text-[0.85rem]">
                <p className="font-medium text-warning m-0 inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  {data.supportIndicators.length} cohort(s) below 75% attendance
                </p>
                <p className="text-text-muted mt-1 mb-0">
                  {data.supportIndicators.map((g: any) => `${g.groupLabel} (${g.percentage}%)`).join(", ")}
                </p>
              </div>
            ) : (
              <p className="text-[0.85rem] text-text-muted m-0">No cohorts are currently below the 75% attendance indicator.</p>
            )}
            <div className="pt-3 border-t border-border-subtle space-y-2">
              <p className="text-[0.78rem] uppercase tracking-[0.06em] text-text-muted m-0">Recent notices</p>
              {data.recentNotices.length === 0 ? (
                <p className="text-[0.85rem] text-text-muted m-0">No published notices yet.</p>
              ) : (
                data.recentNotices.map((n: any) => (
                  <div key={n._id} className="flex items-center justify-between gap-2 text-[0.875rem]">
                    <span className="text-text truncate">{n.title}</span>
                    {n.priority === "important" && <StatusBadge tone="warning">Important</StatusBadge>}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function HodDashboard({ data }: { data: any }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border-subtle rounded-[var(--radius-lg)] border border-border overflow-hidden">
        <MetricTile label="Assigned cohorts" value={data.coordinatedGroups.length} sub={`${data.departments.length} department(s)`} />
        <MetricTile label="Marks to review" value={data.pendingApprovals.length} sub="Submitted by faculty" />
        <MetricTile label="Awaiting publish" value={data.awaitingPublish.length} sub="Approved, not yet live" />
        <MetricTile label="Pending leaves" value={data.pendingLeaves.length} sub="Within assigned scope" />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Review queue: exams &amp; marks</h2>
            <Link to="/platform/assessments" className={buttonClasses("outline", "sm")}>Open marks desk</Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.pendingApprovals.length === 0 && data.awaitingPublish.length === 0 ? (
              <p className="text-[0.875rem] text-text-muted m-0">All submitted assessments are reviewed and published.</p>
            ) : (
              <>
                {data.pendingApprovals.map((a: any) => (
                  <div key={a._id} className="ledger-row flex items-center justify-between gap-3 py-3 border-b border-border-subtle last:border-b-0">
                    <div className="min-w-0">
                      <p className="font-medium text-[0.9rem] text-text truncate m-0">{a.title}</p>
                      <p className="text-[0.78rem] text-text-muted m-0">{a.groupId?.label} · {a.subjectId?.name} · {a.date}</p>
                    </div>
                    <StatusBadge tone="warning">Needs review</StatusBadge>
                  </div>
                ))}
                {data.awaitingPublish.map((a: any) => (
                  <div key={a._id} className="ledger-row flex items-center justify-between gap-3 py-3 border-b border-border-subtle last:border-b-0">
                    <div className="min-w-0">
                      <p className="font-medium text-[0.9rem] text-text truncate m-0">{a.title}</p>
                      <p className="text-[0.78rem] text-text-muted m-0">{a.groupId?.label} · {a.subjectId?.name}</p>
                    </div>
                    <StatusBadge tone="info">Ready to publish</StatusBadge>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Pending leave requests</h2>
            <Link to="/platform/leaves" className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline">
              Review all
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.pendingLeaves.length === 0 ? (
              <p className="text-[0.875rem] text-text-muted m-0">No pending leave requests in your assigned cohorts.</p>
            ) : (
              data.pendingLeaves.map((l: any) => (
                <div key={l._id} className="ledger-row py-3 border-b border-border-subtle last:border-b-0 flex justify-between gap-3">
                  <div>
                    <p className="font-medium text-[0.9rem] m-0">{l.studentId?.fullName} <span className="text-text-muted font-mono text-[0.78rem]">{l.studentId?.rollNo}</span></p>
                    <p className="text-[0.8rem] text-text-muted m-0">{l.startDate} → {l.endDate}</p>
                  </div>
                  <StatusBadge tone="warning">Pending</StatusBadge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Department cohort attendance</h2>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              data={data.attendanceByGroup.map((g: any) => ({
                label: g.groupLabel,
                value: g.percentage,
                meta: `${g.sessionCount} sessions`
              }))}
              emptyLabel="No attendance recorded for your assigned groups yet."
            />
          </CardContent>
        </Card>
        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Students needing follow-up</h2>
          </CardHeader>
          <CardContent>
            {data.studentsNeedingAttention.length === 0 ? (
              <p className="text-[0.875rem] text-text-muted m-0">No students below 75% attendance in recorded sessions.</p>
            ) : (
              <ul className="space-y-2 list-none p-0 m-0">
                {data.studentsNeedingAttention.map((s: any) => (
                  <li key={s.studentId} className="flex items-center justify-between gap-2 text-[0.875rem]">
                    <Link to={`/platform/students/${s.studentId}`} className="text-text font-medium no-underline hover:underline truncate">
                      {s.fullName} <span className="text-text-muted font-mono text-[0.78rem]">{s.rollNo}</span>
                    </Link>
                    <span className="font-mono text-[0.82rem] font-semibold text-danger tabular-nums shrink-0">{s.percentage}%</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function TeacherDashboard({ data }: { data: any }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border-subtle rounded-[var(--radius-lg)] border border-border overflow-hidden">
        <MetricTile label="Classes today" value={data.todaySchedule.length} sub="Active timetable slots" />
        <MetricTile label="Registers pending" value={data.attendancePending.length} sub="Not recorded today" />
        <MetricTile label="Draft / returned exams" value={data.draftAssessments.length} sub="Awaiting completion" />
        <MetricTile label="Submissions to review" value={data.submissionsAwaitingReview} sub={`${data.myAssignmentsCount} assignments`} />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Today&apos;s teaching schedule</h2>
            <Link to="/platform/timetable" className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline">
              Full timetable
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.todaySchedule.length === 0 ? (
              <p className="text-[0.875rem] text-text-muted m-0">No scheduled lectures or periods for today.</p>
            ) : (
              data.todaySchedule.map((slot: any) => (
                <div key={slot._id} className="ledger-row flex items-center justify-between gap-3 py-3 border-b border-border-subtle last:border-b-0">
                  <div>
                    <p className="font-medium text-text m-0">{slot.subjectId?.name} · {slot.groupId?.label}</p>
                    <p className="text-[0.8rem] text-text-muted tabular-nums m-0">
                      {formatMinutes(slot.startMinutes)} – {formatMinutes(slot.endMinutes)}
                      {slot.room ? ` · Room ${slot.room}` : ""}
                    </p>
                  </div>
                  <Link to="/platform/attendance" className={buttonClasses("outline", "sm")}>
                    <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" /> Register
                  </Link>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Quick teaching actions</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Link to="/platform/attendance" className={buttonClasses("primary", "sm")}>Mark attendance</Link>
              <Link to="/platform/assessments" className={buttonClasses("outline", "sm")}>Enter marks</Link>
              <Link to="/platform/assignments" className={buttonClasses("outline", "sm")}>Assignments</Link>
              <Link to="/platform/notices" className={buttonClasses("outline", "sm")}>Post notice</Link>
            </div>
            <div className="pt-3 border-t border-border-subtle space-y-2">
              <p className="text-[0.78rem] uppercase tracking-[0.06em] text-text-muted m-0">Assigned cohorts</p>
              {data.assignments.length === 0 ? (
                <p className="text-[0.85rem] text-text-muted m-0">No teaching assignments configured yet.</p>
              ) : (
                data.assignments.map((a: any) => (
                  <p key={a._id} className="text-[0.875rem] text-text m-0">
                    {a.groupId?.label} — <span className="text-text-muted">{a.subjectId?.name}</span>
                  </p>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function StudentOrParentDashboard({
  data,
  isParent,
  onSelectChild
}: {
  data: any;
  isParent: boolean;
  onSelectChild?: (studentId: string) => void;
}) {
  if (!data.selectedStudent) {
    return (
      <Card>
        <EmptyState
          title={isParent ? "No authorized linked children" : "No student profile linked"}
          description={
            isParent
              ? "Guardian links require administrator verification and active consent for adult college students."
              : "Contact your institution administrator to link your student academic profile."
          }
        />
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {isParent && data.linkedChildren?.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-lg)] border border-border bg-surface p-3.5">
          <Users className="w-4 h-4 text-accent-text shrink-0" aria-hidden="true" />
          <label htmlFor="parent-child-select" className="text-[0.85rem] font-medium text-text">
            Viewing linked child:
          </label>
          <select
            id="parent-child-select"
            value={data.selectedStudent.id}
            onChange={(e) => onSelectChild?.(e.target.value)}
            className="min-h-[38px] w-full sm:w-auto min-w-0 max-w-full rounded-[var(--radius-md)] border border-border bg-bg px-3 text-[0.9rem] text-text"
          >
            {data.linkedChildren.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.fullName} ({c.rollNo} · {c.classLabel})
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border-subtle rounded-[var(--radius-lg)] border border-border overflow-hidden">
        <MetricTile
          label="Attendance"
          value={data.attendanceOverall?.percentage === null || !data.attendanceOverall ? "No data" : `${data.attendanceOverall.percentage}%`}
          sub={`${data.attendanceOverall?.present ?? 0} present · ${data.attendanceOverall?.absent ?? 0} absent`}
        />
        <MetricTile label="Published results" value={data.publishedResults.length} sub="Drafts remain hidden" />
        <MetricTile label="Active coursework" value={data.upcomingAssignments.length} sub="Assigned to cohort" />
        <MetricTile label="Classes today" value={data.todaySchedule.length} sub={data.selectedStudent.groupLabel} />
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Subject-wise attendance</h2>
            <Link to={`/platform/students/${data.selectedStudent.id}`} className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline">
              Full profile
            </Link>
          </CardHeader>
          <CardContent>
            <HorizontalBarChart
              data={data.attendanceBySubject.map((s: any) => ({
                label: s.subjectName,
                value: s.percentage,
                meta: `${s.present + s.late}/${s.present + s.late + s.absent}`
              }))}
              emptyLabel="No attendance sessions recorded yet."
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-6 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Recently published results</h2>
            <Link to="/platform/assessments" className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline">
              All results
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.publishedResults.length === 0 ? (
              <p className="text-[0.875rem] text-text-muted m-0">No published assessment results yet.</p>
            ) : (
              data.publishedResults.slice(0, 6).map((r: any) => (
                <div key={r.assessmentId} className="ledger-row flex items-center justify-between gap-3 py-3 border-b border-border-subtle last:border-b-0">
                  <div className="min-w-0">
                    <p className="font-medium text-text m-0 truncate">{r.title}</p>
                    <p className="text-[0.78rem] text-text-muted m-0">{r.subjectName} · {r.date}</p>
                  </div>
                  <span className="tabular-nums font-medium text-text shrink-0">
                    {r.attendanceState === "absent" ? "Absent" : `${r.marksObtained ?? "—"}/${r.maxMarks}`}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Assignments &amp; deadlines</h2>
            <Link to="/platform/assignments" className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline">
              Open
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.upcomingAssignments.length === 0 ? (
              <p className="text-[0.875rem] text-text-muted m-0">No active assignments.</p>
            ) : (
              data.upcomingAssignments.slice(0, 5).map((a: any) => (
                <div key={a.id} className="flex items-center justify-between gap-2 text-[0.875rem] py-1.5 border-b border-border-subtle last:border-b-0">
                  <div className="min-w-0">
                    <p className="font-medium text-text truncate m-0">{a.title}</p>
                    <p className="text-[0.76rem] text-text-muted m-0">{a.subjectName} · Due {a.dueDate}</p>
                  </div>
                  <StatusBadge tone={a.submissionStatus === "reviewed" ? "success" : a.submissionStatus === "submitted" ? "info" : "warning"}>
                    {a.submissionStatus}
                  </StatusBadge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6 min-w-0">
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Today&apos;s schedule &amp; notices</h2>
            <Link to="/platform/leaves" className="text-[0.82rem] font-medium text-accent-text no-underline hover:underline">
              Leave requests
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.todaySchedule.length === 0 ? (
              <p className="text-[0.85rem] text-text-muted m-0">No classes scheduled today.</p>
            ) : (
              <div className="space-y-1.5">
                {data.todaySchedule.map((slot: any) => (
                  <p key={slot._id} className="text-[0.875rem] m-0 tabular-nums text-text">
                    {formatMinutes(slot.startMinutes)}–{formatMinutes(slot.endMinutes)} · {slot.subjectId?.name}
                    {slot.room ? ` (${slot.room})` : ""}
                  </p>
                ))}
              </div>
            )}
            <div className="pt-3 border-t border-border-subtle space-y-1.5">
              <p className="text-[0.76rem] uppercase tracking-[0.06em] text-text-muted m-0">Notices</p>
              {data.notices.length === 0 ? (
                <p className="text-[0.85rem] text-text-muted m-0">No active notices.</p>
              ) : (
                data.notices.slice(0, 4).map((n: any) => (
                  <p key={n._id} className="text-[0.85rem] text-text m-0">{n.title}</p>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
