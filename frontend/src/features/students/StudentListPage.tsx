import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Eye, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { deleteStudent, getStudents, isSampleModeEnabled, setSampleModeEnabled } from "../../lib/api";
import type { Student } from "../../types/academic";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Input } from "../../components/ui/FormControls";
import { Dialog } from "../../components/ui/Dialog";
import { Card, CardContent, StatusBadge } from "../../components/ui/Surface";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

export function StudentListPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [pendingDelete, setPendingDelete] = useState<Student | null>(null);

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

  const deleteMutation = useMutation({
    mutationFn: deleteStudent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      notify(`Removed ${pendingDelete?.name ?? "student"} from directory.`, "success");
      setPendingDelete(null);
    },
    onError: () => {
      notify("Could not delete this student record. Check connection and try again.", "error");
    }
  });

  const filtered = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        (s.email ?? "").toLowerCase().includes(q)
    );
  }, [students, deferredSearch]);

  const sampleMode = isSampleModeEnabled();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] leading-tight">
              Students
            </h1>
            {sampleMode && <StatusBadge tone="warning">Sample data</StatusBadge>}
          </div>
          <p className="text-[0.95rem] text-text-muted mt-1 tabular-nums">
            {isLoading
              ? "Loading directory..."
              : `${filtered.length} of ${students.length} student${students.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <Link to="/add" className={buttonClasses("primary", "md")}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add student
        </Link>
      </div>

      {/* Search field */}
      <div className="relative max-w-md">
        <label htmlFor="student-search" className="visually-hidden">
          Search students by name, roll number, class, or email
        </label>
        <Search
          className="w-4 h-4 text-text-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <Input
          id="student-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, roll no, class, or email..."
          className="pl-10"
        />
      </div>

      {isError && (
        <ErrorState
          title="Could not load student directory"
          description="Verify your local API server is running, or switch to isolated synthetic sample data to continue testing CRUD workflows."
          onRetry={() => refetch()}
          secondaryAction={
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setSampleModeEnabled(true);
                window.dispatchEvent(new Event("scholia-data-mode-change"));
                refetch();
              }}
            >
              Explore with sample data
            </Button>
          }
        />
      )}

      {isLoading && (
        <Card>
          <CardContent className="space-y-3">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <Card>
          <EmptyState
            icon={<Users className="w-5 h-5" aria-hidden="true" />}
            title={search ? "No matching students" : "No students yet"}
            description={
              search
                ? `No records matched "${search}". Try clearing the search or checking the roll number.`
                : "Create your first student record to start building the directory."
            }
            action={
              search ? (
                <Button variant="outline" size="sm" onClick={() => setSearch("")}>
                  Clear search
                </Button>
              ) : (
                <Link to="/add" className={buttonClasses("primary", "sm")}>
                  Add student
                </Link>
              )
            }
          />
        </Card>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <>
          {/* Desktop / tablet semantic data table */}
          <Card className="hidden md:block overflow-hidden">
            <div className="table-scroll">
              <table className="w-full border-collapse text-left">
                <caption className="visually-hidden">Student directory records</caption>
                <thead className="bg-surface-alt/70 border-b border-border-subtle">
                  <tr>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">
                      Name
                    </th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">
                      Roll no
                    </th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">
                      Class / Batch
                    </th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">
                      Email
                    </th>
                    <th scope="col" className="px-5 py-3 text-right text-[0.8rem] font-semibold text-text-muted">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filtered.map((student) => (
                    <tr key={student._id} className="hover:bg-surface-alt/35 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-text">{student.name}</td>
                      <td className="px-5 py-3.5 font-mono text-[0.84rem] text-text-muted tabular-nums whitespace-nowrap">
                        {student.rollNo}
                      </td>
                      <td className="px-5 py-3.5 text-[0.9rem] text-text-muted">
                        {student.className}
                      </td>
                      <td className="px-5 py-3.5 text-[0.88rem] text-text-muted">
                        {student.email || "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            to={`/student/${student._id}`}
                            className={buttonClasses("ghost", "sm")}
                            aria-label={`View ${student.name}`}
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                            <span>View</span>
                          </Link>
                          <Link
                            to={`/edit/${student._id}`}
                            className={buttonClasses("warning", "sm")}
                            aria-label={`Edit ${student.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </Link>
                          <Button
                            variant="danger"
                            size="sm"
                            aria-label={`Delete ${student.name}`}
                            onClick={() => setPendingDelete(student)}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile card list (zero horizontal overflow at 320px–767px) */}
          <ul className="md:hidden space-y-3 list-none p-0 m-0">
            {filtered.map((student) => (
              <li key={student._id}>
                <Card>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-[1rem] text-text truncate">{student.name}</p>
                        <p className="text-[0.875rem] text-text-muted mt-0.5">
                          {student.className}
                        </p>
                      </div>
                      <span className="font-mono text-[0.75rem] text-accent-text bg-accent-soft px-2 py-0.5 rounded-[var(--radius-sm)] shrink-0 tabular-nums">
                        {student.rollNo}
                      </span>
                    </div>
                    {student.email && (
                      <p className="text-[0.82rem] text-text-subtle truncate">{student.email}</p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-border-subtle">
                      <Link
                        to={`/student/${student._id}`}
                        className={buttonClasses("outline", "sm", "flex-1")}
                      >
                        View
                      </Link>
                      <Link
                        to={`/edit/${student._id}`}
                        className={buttonClasses("warning", "sm", "flex-1")}
                      >
                        Edit
                      </Link>
                      <Button
                        variant="danger"
                        size="sm"
                        className="flex-1"
                        onClick={() => setPendingDelete(student)}
                      >
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Native <dialog> delete confirmation replacing window.confirm() */}
      <Dialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Remove student record?"
        description={
          pendingDelete
            ? `This will remove ${pendingDelete.name} (${pendingDelete.rollNo}) from ${
                sampleMode ? "your local browser sample data" : "the connected database"
              }.`
            : undefined
        }
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (pendingDelete) deleteMutation.mutate(pendingDelete._id);
              }}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete student"}
            </Button>
          </>
        }
      >
        <p className="text-[0.9rem] text-text-muted leading-relaxed">
          Confirm only if you no longer need this record.
        </p>
      </Dialog>
    </div>
  );
}
