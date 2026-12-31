import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Field, Input, Select } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface AcademicsOverview {
  years: Array<{ _id: string; label: string; isCurrent: boolean; status: string }>;
  departments: Array<{ _id: string; name: string; code: string }>;
  programmes: Array<{ _id: string; name: string; code: string; durationTerms: number }>;
  groups: Array<{ _id: string; label: string; code: string; kind: string; status: string }>;
  subjects: Array<{ _id: string; name: string; code: string; credits?: number }>;
}

export function AcademicsPage() {
  const { user, institution } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const canManage = Boolean(user?.roles.includes("administrator"));
  const isCollege = institution?.type === "college";

  const [yearLabel, setYearLabel] = useState("");
  const [groupLabel, setGroupLabel] = useState("");
  const [groupCode, setGroupCode] = useState("");
  const [groupKind, setGroupKind] = useState<"standard" | "section" | "semester" | "batch">(
    isCollege ? "batch" : "section"
  );
  const [subjName, setSubjName] = useState("");
  const [subjCode, setSubjCode] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "academics", "overview"],
    queryFn: () => apiV1<AcademicsOverview>("/academics/overview")
  });

  const addYear = useMutation({
    mutationFn: () =>
      apiV1("/academics/years", {
        method: "POST",
        json: { label: yearLabel, startsOn: "2026-06-01", endsOn: "2027-04-30", isCurrent: true }
      }),
    onSuccess: () => {
      setYearLabel("");
      queryClient.invalidateQueries({ queryKey: ["v1", "academics"] });
      notify("Academic year added.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const addGroup = useMutation({
    mutationFn: () =>
      apiV1("/academics/groups", {
        method: "POST",
        json: {
          academicYearId: data?.years[0]?._id,
          kind: groupKind,
          label: groupLabel,
          code: groupCode
        }
      }),
    onSuccess: () => {
      setGroupLabel("");
      setGroupCode("");
      queryClient.invalidateQueries({ queryKey: ["v1", "academics"] });
      notify("Academic group added.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const addSubject = useMutation({
    mutationFn: () =>
      apiV1("/academics/subjects", {
        method: "POST",
        json: { name: subjName, code: subjCode }
      }),
    onSuccess: () => {
      setSubjName("");
      setSubjCode("");
      queryClient.invalidateQueries({ queryKey: ["v1", "academics"] });
      notify("Subject added.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (isError || !data) {
    return <ErrorState description="Unable to load academic structure." onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Academic structure
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            {isCollege
              ? "College mode: Department → Programme → Academic Year → Semester → Batch → Subject."
              : "School mode: Academic Year → Standard / Class → Section → Subject."}
          </p>
        </div>
        <HelpLink topic="admin-structure" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Academic years</h2>
            <StatusBadge tone="neutral">{data.years.length}</StatusBadge>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.years.length === 0 ? (
              <EmptyState title="No academic years" description="Create an academic year to organize groups." />
            ) : (
              <ul className="divide-y divide-border-subtle border-t border-b border-border-subtle list-none p-0 m-0">
                {data.years.map((y) => (
                  <li key={y._id} className="flex items-center justify-between py-2.5">
                    <span className="font-medium">{y.label}</span>
                    {y.isCurrent && <StatusBadge tone="success">Current</StatusBadge>}
                  </li>
                ))}
              </ul>
            )}
            {canManage && (
              <div className="flex gap-2 pt-2 border-t border-border-subtle">
                <Input
                  aria-label="New academic year label"
                  placeholder="e.g. 2026-2027"
                  value={yearLabel}
                  onChange={(e) => setYearLabel(e.target.value)}
                />
                <Button size="sm" disabled={!yearLabel || addYear.isPending} onClick={() => addYear.mutate()}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.2rem] font-medium">Subjects</h2>
            <StatusBadge tone="neutral">{data.subjects.length}</StatusBadge>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.subjects.length === 0 ? (
              <EmptyState title="No subjects yet" description="Add subjects to connect faculty and groups." />
            ) : (
              <ul className="divide-y divide-border-subtle border-t border-b border-border-subtle list-none p-0 m-0">
                {data.subjects.map((s) => (
                  <li key={s._id} className="flex items-center justify-between py-2.5">
                    <span className="font-medium">{s.name}</span>
                    <span className="font-mono text-[0.78rem] text-accent-text">{s.code}</span>
                  </li>
                ))}
              </ul>
            )}
            {canManage && (
              <div className="grid sm:grid-cols-[1fr_120px_auto] gap-2 pt-2 border-t border-border-subtle">
                <Input
                  aria-label="Subject name"
                  placeholder="Subject name"
                  value={subjName}
                  onChange={(e) => setSubjName(e.target.value)}
                />
                <Input
                  aria-label="Subject code"
                  placeholder="Code"
                  value={subjCode}
                  onChange={(e) => setSubjCode(e.target.value)}
                />
                <Button
                  size="sm"
                  disabled={!subjName || !subjCode || addSubject.isPending}
                  onClick={() => addSubject.mutate()}
                >
                  Add
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-display text-[1.2rem] font-medium">
            {isCollege ? "Semesters & batches" : "Standards & sections"}
          </h2>
          <StatusBadge tone="accent">{data.groups.length}</StatusBadge>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.groups.length === 0 ? (
            <EmptyState title="No academic groups configured" description="Create sections or semester batches below." />
          ) : (
            <div className="table-scroll -mx-5 sm:-mx-6 border-t border-b border-border-subtle">
              <table className="w-full border-collapse text-left text-[0.875rem]">
                <thead className="bg-surface-alt/50 border-b border-border-subtle font-mono text-[0.72rem] uppercase tracking-[0.05em] text-text-subtle">
                  <tr>
                    <th scope="col" className="py-2.5 pl-5 sm:pl-6 pr-3 font-medium">Code</th>
                    <th scope="col" className="py-2.5 px-3 font-medium">Label</th>
                    <th scope="col" className="py-2.5 px-3 font-medium">Kind</th>
                    <th scope="col" className="py-2.5 pl-3 pr-5 sm:pr-6 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {data.groups.map((g) => (
                    <tr key={g._id}>
                      <td className="py-2.5 pl-5 sm:pl-6 pr-3 font-mono text-[0.78rem] text-accent-text">{g.code}</td>
                      <td className="py-2.5 px-3 font-medium text-text">{g.label}</td>
                      <td className="py-2.5 px-3 text-text-muted capitalize">{g.kind}</td>
                      <td className="py-2.5 pl-3 pr-5 sm:pr-6 text-right text-text-muted capitalize">{g.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {canManage && data.years.length > 0 && (
            <div className="grid sm:grid-cols-4 gap-3 pt-4 border-t border-border-subtle items-end">
              <Field label="Kind" htmlFor="grp-kind">
                <Select
                  id="grp-kind"
                  value={groupKind}
                  onChange={(e) =>
                    setGroupKind(e.target.value as "standard" | "section" | "semester" | "batch")
                  }
                >
                  <option value="standard">Standard / Class</option>
                  <option value="section">Section</option>
                  <option value="semester">Semester</option>
                  <option value="batch">Batch</option>
                </Select>
              </Field>
              <Field label="Label" htmlFor="grp-label">
                <Input id="grp-label" value={groupLabel} onChange={(e) => setGroupLabel(e.target.value)} placeholder="e.g. Grade 10 - A" />
              </Field>
              <Field label="Code" htmlFor="grp-code">
                <Input id="grp-code" value={groupCode} onChange={(e) => setGroupCode(e.target.value)} placeholder="e.g. G10-A" />
              </Field>
              <Button
                disabled={!groupLabel || !groupCode || addGroup.isPending}
                onClick={() => addGroup.mutate()}
              >
                Add group
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
