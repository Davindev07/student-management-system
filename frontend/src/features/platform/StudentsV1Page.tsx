import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Archive, Plus, Search } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, Input } from "../../components/ui/FormControls";
import { Card, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface StudentV1 {
  _id: string;
  fullName: string;
  rollNo: string;
  classLabel: string;
  email?: string;
  isAdult?: boolean;
  status: "active" | "archived";
}

export function StudentsV1Page() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const canManage = Boolean(user?.roles.includes("administrator"));
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const [fullName, setFullName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [classLabel, setClassLabel] = useState("");
  const [email, setEmail] = useState("");
  const [isAdult, setIsAdult] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "students", search, page],
    queryFn: () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: "15" });
      if (search.trim()) qs.set("search", search.trim());
      return apiV1<{
        data: StudentV1[];
        pagination: { page: number; totalPages: number; totalItems: number };
      }>(`/students?${qs}`);
    }
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiV1("/students", {
        method: "POST",
        json: { fullName, rollNo, classLabel, email, isAdult }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "students"] });
      notify("Student profile created.", "success");
      setCreateOpen(false);
      setFullName("");
      setRollNo("");
      setClassLabel("");
      setEmail("");
      setIsAdult(false);
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) =>
      apiV1(`/students/${id}`, { method: "PATCH", json: { status: "archived" } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "students"] });
      notify("Student archived (non-destructive).", "info");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Student profiles
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Scoped strictly by your institution role and assignments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HelpLink topic="admin-students" />
          {canManage && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add student
            </Button>
          )}
        </div>
      </div>

      <div className="relative max-w-sm">
        <label htmlFor="v1-student-search" className="visually-hidden">Search students</label>
        <Search className="w-4 h-4 text-text-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
        <Input
          id="v1-student-search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search name, roll no, or group..."
          className="pl-10"
        />
      </div>

      {isError && <ErrorState description="Unable to load student profiles." onRetry={() => refetch()} />}
      {isLoading && <Skeleton className="h-56 w-full" />}

      {!isLoading && !isError && data && data.data.length === 0 && (
        <Card>
          <EmptyState
            title="No visible student records"
            description="No student profiles match your current search and authorization scope."
          />
        </Card>
      )}

      {!isLoading && !isError && data && data.data.length > 0 && (
        <>
          <Card className="overflow-hidden">
            <div className="table-scroll">
              <table className="w-full border-collapse text-left">
                <caption className="visually-hidden">Authorized student profiles</caption>
                <thead className="bg-surface-alt/70 border-b border-border-subtle">
                  <tr>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Name</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Roll no</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Group</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Status</th>
                    {canManage && (
                      <th scope="col" className="px-5 py-3 text-right text-[0.8rem] font-semibold text-text-muted">Action</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {data.data.map((st) => (
                    <tr key={st._id} className="hover:bg-surface-alt/30">
                    <td className="px-5 py-3.5">
                        <Link
                          to={`/platform/students/${st._id}`}
                          className="font-medium text-text hover:text-accent-text hover:underline no-underline"
                        >
                          {st.fullName}
                        </Link>
                        {st.isAdult && <span className="block text-[0.75rem] text-text-subtle">Adult student (consent gated)</span>}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[0.84rem] text-text-muted tabular-nums">
                        {st.rollNo}
                      </td>
                      <td className="px-5 py-3.5 text-[0.9rem] text-text-muted">{st.classLabel}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge tone={st.status === "active" ? "success" : "neutral"}>
                          {st.status}
                        </StatusBadge>
                      </td>
                      {canManage && (
                        <td className="px-5 py-3.5 text-right">
                          {st.status === "active" && (
                            <Button variant="outline" size="sm" onClick={() => archiveMutation.mutate(st._id)}>
                              <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                              Archive
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="flex items-center justify-between text-[0.875rem] text-text-muted">
            <span className="tabular-nums">
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.totalItems} records)
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add student profile"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={createMutation.isPending} onClick={() => createMutation.mutate()}>
              {createMutation.isPending ? "Saving..." : "Save student"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name" htmlFor="v1-st-name" required>
            <Input id="v1-st-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Roll number" htmlFor="v1-st-roll" required>
              <Input id="v1-st-roll" className="font-mono" value={rollNo} onChange={(e) => setRollNo(e.target.value)} />
            </Field>
            <Field label="Class / Batch" htmlFor="v1-st-group" required>
              <Input id="v1-st-group" value={classLabel} onChange={(e) => setClassLabel(e.target.value)} />
            </Field>
          </div>
          <Field label="Email" htmlFor="v1-st-email">
            <Input id="v1-st-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-[0.875rem] text-text cursor-pointer">
            <input type="checkbox" checked={isAdult} onChange={(e) => setIsAdult(e.target.checked)} className="accent-[var(--accent)]" />
            Adult college student (requires consent for guardian access)
          </label>
        </div>
      </Dialog>
    </div>
  );
}
