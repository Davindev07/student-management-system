import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Pencil } from "lucide-react";
import { getStudent } from "../../lib/api";
import { formatShortDate } from "../../lib/utils";
import { buttonClasses } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Surface";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";

export function StudentDetailsPage() {
  const { id = "" } = useParams();

  const { data: student, isLoading, isError, refetch } = useQuery({
    queryKey: ["student", id],
    queryFn: () => getStudent(id),
    enabled: Boolean(id),
    retry: 1
  });

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-2xl">
        <Skeleton className="h-9 w-64" />
        <Card>
          <CardContent className="space-y-4 p-6">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-6 w-3/4" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError || !student) {
    return (
      <div className="space-y-4 max-w-2xl">
        <Link
          to="/students"
          className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-text-muted hover:text-text no-underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to students
        </Link>
        <ErrorState
          title="Student record unavailable"
          description="We could not locate this student profile. It may have been removed or your local API may be offline."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  const rows = [
    { label: "Roll number", value: student.rollNo, mono: true },
    { label: "Class / Batch", value: student.className },
    { label: "Email", value: student.email || "—" },
    { label: "Phone", value: student.phone || "—" },
    { label: "Date of birth", value: student.dob ? formatShortDate(student.dob) : "—" },
    { label: "Address", value: student.address || "—" }
  ];

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <Link
          to="/students"
          className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-text-muted hover:text-text no-underline mb-3"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to students
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] leading-tight">
              {student.name}
            </h1>
            <p className="text-[0.95rem] text-text-muted mt-1">
              <span className="font-mono tabular-nums">{student.rollNo}</span>
              {" · "}
              {student.className}
            </p>
          </div>
          <Link to={`/edit/${student._id}`} className={buttonClasses("warning", "md")}>
            <Pencil className="w-4 h-4" aria-hidden="true" />
            Edit profile
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <dl className="divide-y divide-border-subtle m-0">
            {rows.map((row) => (
              <div
                key={row.label}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1"
              >
                <dt className="text-[0.875rem] text-text-muted">{row.label}</dt>
                <dd
                  className={`text-[0.95rem] font-medium text-text sm:text-right m-0 ${
                    row.mono ? "font-mono tabular-nums" : ""
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
