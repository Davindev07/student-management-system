import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiV1, type AuthInstitution } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Field, Input, Select } from "../../components/ui/FormControls";
import { Card, CardContent, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

type InstitutionData = AuthInstitution & { contactEmail?: string };

function InstitutionForm({ data, canManage }: { data: InstitutionData; canManage: boolean }) {
  const { refreshSession } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const [name, setName] = useState(data.name);
  const [type, setType] = useState<"school" | "college">(data.type);
  const [timezone, setTimezone] = useState(data.timezone);
  const [contactEmail, setContactEmail] = useState(data.contactEmail ?? "");
  const [requireConsent, setRequireConsent] = useState(Boolean(data.requireAdultGuardianConsent));

  const mutation = useMutation({
    mutationFn: () =>
      apiV1("/institution", {
        method: "PATCH",
        json: { name, type, timezone, contactEmail, requireAdultGuardianConsent: requireConsent }
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "institution"] });
      void refreshSession();
      notify("Institution configuration saved.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  return (
    <Card>
      <CardContent className="p-6 space-y-5">
        <Field label="Institution name" htmlFor="inst-name" required>
          <Input
            id="inst-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canManage}
          />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Institution type" htmlFor="inst-type">
            <Select
              id="inst-type"
              value={type}
              onChange={(e) => setType(e.target.value as "school" | "college")}
              disabled={!canManage}
            >
              <option value="school">School (Class → Section → Subject)</option>
              <option value="college">College (Dept → Programme → Sem → Batch)</option>
            </Select>
          </Field>
          <Field label="Timezone" htmlFor="inst-tz">
            <Input
              id="inst-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={!canManage}
            />
          </Field>
        </div>

        <Field label="Contact email" htmlFor="inst-email">
          <Input
            id="inst-email"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            disabled={!canManage}
          />
        </Field>

        <label className="flex items-start gap-2.5 text-[0.9rem] text-text cursor-pointer">
          <input
            type="checkbox"
            checked={requireConsent}
            onChange={(e) => setRequireConsent(e.target.checked)}
            disabled={!canManage}
            className="mt-1 accent-[var(--accent)]"
          />
          <span>
            Require explicit student consent before guardians can access adult college student
            records.
          </span>
        </label>

        {canManage ? (
          <div className="pt-2 border-t border-border-subtle">
            <Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
              {mutation.isPending ? "Saving..." : "Save settings"}
            </Button>
          </div>
        ) : (
          <p className="text-[0.84rem] text-text-subtle">
            Read-only view. Only administrators can modify institution settings.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function InstitutionPage() {
  const { user } = useAuth();
  const canManage = Boolean(user?.roles.includes("administrator"));

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "institution"],
    queryFn: () => apiV1<InstitutionData>("/institution")
  });

  if (isLoading) return <Skeleton className="h-64 w-full max-w-2xl" />;
  if (isError || !data) {
    return (
      <ErrorState
        description="Unable to load institution configuration."
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Institution settings
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Configure school or college structure and guardian consent rules.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpLink topic="admin-institution" />
          <StatusBadge tone="accent">{data.type === "college" ? "College" : "School"}</StatusBadge>
        </div>
      </div>
      <InstitutionForm key={data.id} data={data} canManage={canManage} />
    </div>
  );
}
