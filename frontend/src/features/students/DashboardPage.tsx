import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Plus, Users } from "lucide-react";
import { getStudents, isSampleModeEnabled, setSampleModeEnabled } from "../../lib/api";
import { formatShortDate } from "../../lib/utils";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";

export function DashboardPage() {
  const queryClient = useQueryClient();

  const { data: students = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["students"],
    queryFn: getStudents,
    retry: 1
  });

  useEffect(() => {
    const onModeChange = () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
    };
    window.addEventListener("scholia-data-mode-change", onModeChange);
    return () => window.removeEventListener("scholia-data-mode-change", onModeChange);
  }, [queryClient]);

  const totalStudents = students.length;
  const totalCohorts = new Set(students.map((s) => s.className)).size;
  const recent = students.slice(0, 5);
  const sampleMode = isSampleModeEnabled();

  const enableSamplePreview = () => {
    setSampleModeEnabled(true);
    window.dispatchEvent(new Event("scholia-data-mode-change"));
    refetch();
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] leading-tight">
            Dashboard
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Overview of active student records{sampleMode ? " (synthetic sample data)" : ""}.
          </p>
        </div>
        <Link to="/add" className={buttonClasses("primary", "md")}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add student
        </Link>
      </div>

      {isError && (
        <ErrorState
          title="Local backend API is not reachable"
          description="No connection was made to your local API server. You can start the local backend, or switch to isolated synthetic sample data to preview every screen safely without touching production."
          onRetry={() => refetch()}
          secondaryAction={
            <Button variant="primary" size="sm" onClick={enableSamplePreview}>
              Explore with sample data
            </Button>
          }
        />
      )}

      {/* Calm operational summary strip */}
      <div className="grid sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="py-5">
            <p className="text-[0.84rem] text-text-muted">Total students</p>
            {isLoading ? (
              <Skeleton className="h-9 w-20 mt-2" />
            ) : (
              <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
                {isError ? "—" : totalStudents}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <p className="text-[0.84rem] text-text-muted">Classes &amp; batches</p>
            {isLoading ? (
              <Skeleton className="h-9 w-20 mt-2" />
            ) : (
              <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
                {isError ? "—" : totalCohorts}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="py-5">
            <p className="text-[0.84rem] text-text-muted">Most recent record</p>
            {isLoading ? (
              <Skeleton className="h-7 w-36 mt-2.5" />
            ) : (
              <p className="text-[1.05rem] font-medium text-text mt-2 truncate">
                {isError ? "—" : recent[0]?.name ?? "No records yet"}
              </p>
            )}
            {!isLoading && !isError && recent[0]?.createdAt && (
              <p className="text-[0.8rem] text-text-subtle mt-0.5">
                Added {formatShortDate(recent[0].createdAt)}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recently added table */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-[1.25rem] font-medium">Recently added</h2>
            {sampleMode && <StatusBadge tone="warning">Sample</StatusBadge>}
          </div>
          <Link
            to="/students"
            className="text-[0.875rem] font-medium text-accent-text hover:underline inline-flex items-center gap-1 no-underline"
          >
            View all
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </CardHeader>

        {isLoading && (
          <CardContent className="space-y-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        )}

        {!isLoading && !isError && recent.length === 0 && (
          <EmptyState
            icon={<Users className="w-5 h-5" aria-hidden="true" />}
            title="No students recorded yet"
            description="Add your first student profile to populate the dashboard overview."
            action={
              <Link to="/add" className={buttonClasses("primary", "sm")}>
                Add first student
              </Link>
            }
          />
        )}

        {!isLoading && !isError && recent.length > 0 && (
          <div className="table-scroll">
            <table className="w-full border-collapse text-left">
              <caption className="visually-hidden">Five most recently added student records</caption>
              <thead className="bg-surface-alt/70 border-b border-border-subtle">
                <tr>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">
                    Name
                  </th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">
                    Roll no
                  </th>
                  <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted hidden sm:table-cell">
                    Class / Batch
                  </th>
                  <th scope="col" className="px-5 py-3 text-right text-[0.8rem] font-semibold text-text-muted">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {recent.map((student) => (
                  <tr key={student._id} className="hover:bg-surface-alt/40 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-text">{student.name}</td>
                    <td className="px-5 py-3.5 font-mono text-[0.84rem] text-text-muted tabular-nums whitespace-nowrap">
                      {student.rollNo}
                    </td>
                    <td className="px-5 py-3.5 text-[0.9rem] text-text-muted hidden sm:table-cell">
                      {student.className}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <Link
                        to={`/student/${student._id}`}
                        className={buttonClasses("outline", "sm")}
                      >
                        View
                        <span className="visually-hidden"> {student.name}</span>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
