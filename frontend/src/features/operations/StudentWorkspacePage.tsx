import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";

interface WorkspacePayload {
  student: {
    _id: string;
    fullName: string;
    rollNo: string;
    classLabel: string;
    email?: string;
    phone?: string;
    address?: string;
    isAdult?: boolean;
    status: string;
  };
  attendance: {
    summary: { present: number; late: number; absent: number; excused: number; percentage: number | null };
    recent: Array<{ date: string; periodLabel: string; status: string | null }>;
  };
  assessments: Array<{
    _id: string;
    title: string;
    date: string;
    maxMarks: number;
    status: string;
    result: { marksObtained?: number; attendanceState: string } | null;
  }>;
  assignments: Array<{ _id: string; title: string; dueDate: string; maxMarks: number }>;
  leaves: Array<{ _id: string; startDate: string; endDate: string; status: string }>;
}

export function StudentWorkspacePage() {
  const { id = "" } = useParams();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "student-workspace", id],
    queryFn: () => apiV1<WorkspacePayload>(`/students/${id}/workspace`),
    enabled: Boolean(id)
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError || !data) {
    return (
      <ErrorState
        title="Student workspace unavailable"
        description="You may not have permission to view this student record."
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link to="/platform/students" className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-text-muted hover:text-text no-underline mb-3">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to students
        </Link>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
              {data.student.fullName}
            </h1>
            <p className="text-[0.95rem] text-text-muted mt-1">
              <span className="font-mono tabular-nums">{data.student.rollNo}</span> · {data.student.classLabel}
            </p>
          </div>
          <StatusBadge tone={data.student.status === "active" ? "success" : "neutral"}>
            {data.student.status}
          </StatusBadge>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="py-5">
            <p className="text-[0.84rem] text-text-muted">Attendance</p>
            <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
              {data.attendance.summary.percentage === null ? "—" : `${data.attendance.summary.percentage}%`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5">
            <p className="text-[0.84rem] text-text-muted">Visible assessments</p>
            <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
              {data.assessments.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-5">
            <p className="text-[0.84rem] text-text-muted">Active assignments</p>
            <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
              {data.assignments.length}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader><h2 className="font-display text-[1.15rem] font-medium">Assessments &amp; results</h2></CardHeader>
          <CardContent className="space-y-2.5">
            {data.assessments.length === 0 ? (
              <p className="text-[0.9rem] text-text-muted">No published results yet.</p>
            ) : (
              data.assessments.map((a) => (
                <div key={a._id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border-subtle bg-bg px-4 py-3">
                  <div>
                    <p className="font-medium text-text">{a.title}</p>
                    <p className="text-[0.8rem] text-text-muted">{a.date}</p>
                  </div>
                  <span className="font-mono text-[0.86rem] tabular-nums font-medium">
                    {a.result?.marksObtained ?? "—"} / {a.maxMarks}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><h2 className="font-display text-[1.15rem] font-medium">Leave history</h2></CardHeader>
          <CardContent className="space-y-2.5">
            {data.leaves.length === 0 ? (
              <p className="text-[0.9rem] text-text-muted">No leave requests recorded.</p>
            ) : (
              data.leaves.map((l) => (
                <div key={l._id} className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border-subtle bg-bg px-4 py-3">
                  <span className="font-mono text-[0.82rem] tabular-nums">{l.startDate} → {l.endDate}</span>
                  <StatusBadge tone={l.status === "approved" ? "success" : "warning"}>{l.status}</StatusBadge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
