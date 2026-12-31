import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Field, Input } from "../../components/ui/FormControls";
import { Card, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface FacultyItem {
  _id: string;
  fullName: string;
  employeeCode: string;
  designation: string;
  email?: string;
  status: string;
}

export function FacultyPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const canManage = Boolean(user?.roles.includes("administrator"));
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [employeeCode, setEmployeeCode] = useState("");
  const [designation, setDesignation] = useState("Teacher / Lecturer");
  const [email, setEmail] = useState("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "faculty"],
    queryFn: () => apiV1<{ data: FacultyItem[] }>("/faculty")
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiV1("/faculty", { method: "POST", json: { fullName, employeeCode, designation, email } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "faculty"] });
      notify("Faculty profile created.", "success");
      setOpen(false);
      setFullName("");
      setEmployeeCode("");
      setEmail("");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Faculty
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Teaching staff profiles and academic assignment readiness.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HelpLink topic="admin-faculty" />
          {canManage && (
            <Button onClick={() => setOpen(true)}>
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add faculty
            </Button>
          )}
        </div>
      </div>

      {isError && <ErrorState description="Unable to load faculty profiles." onRetry={() => refetch()} />}
      {isLoading && <Skeleton className="h-48 w-full" />}

      {!isLoading && !isError && data && (
        data.data.length === 0 ? (
          <Card>
            <EmptyState title="No faculty records yet" description="Add faculty profiles to begin assigning subjects and classes." />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="table-scroll">
              <table className="w-full border-collapse text-left">
                <caption className="visually-hidden">Faculty directory</caption>
                <thead className="bg-surface-alt/70 border-b border-border-subtle">
                  <tr>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Name</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Employee code</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Designation</th>
                    <th scope="col" className="px-5 py-3 text-[0.8rem] font-semibold text-text-muted">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {data.data.map((f) => (
                    <tr key={f._id} className="hover:bg-surface-alt/30">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-text">{f.fullName}</p>
                        {f.email && <p className="text-[0.82rem] text-text-muted">{f.email}</p>}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[0.84rem] text-text-muted tabular-nums">{f.employeeCode}</td>
                      <td className="px-5 py-3.5 text-[0.9rem] text-text-muted">{f.designation}</td>
                      <td className="px-5 py-3.5"><StatusBadge tone={f.status === "active" ? "success" : f.status === "inactive" ? "warning" : "neutral"}>{f.status}</StatusBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      )}

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add faculty profile"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" disabled={createMutation.isPending} onClick={() => createMutation.mutate()}>
              Save faculty
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name" htmlFor="fac-name" required>
            <Input id="fac-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="Employee code" htmlFor="fac-code" required>
            <Input id="fac-code" className="font-mono" value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} />
          </Field>
          <Field label="Designation" htmlFor="fac-desig" required>
            <Input id="fac-desig" value={designation} onChange={(e) => setDesignation(e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="fac-email">
            <Input id="fac-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
      </Dialog>
    </div>
  );
}
