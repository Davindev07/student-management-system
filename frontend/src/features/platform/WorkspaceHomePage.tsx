import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Tabs } from "../../components/ui/Tabs";
import { Skeleton } from "../../components/ui/Feedback";
import { StatusBadge } from "../../components/ui/Surface";
import {
  AdminDashboard,
  HodDashboard,
  PrincipalDashboard,
  StudentOrParentDashboard,
  TeacherDashboard
} from "../dashboards/RoleDashboards";

/* eslint-disable @typescript-eslint/no-explicit-any */
interface DashboardPayload {
  activeRole: string;
  availableRoles: string[];
  institution: {
    id: string;
    name: string;
    code: string;
    type: "school" | "college";
  } | null;
  metricDefinitions: Record<string, string>;
  dashboard: any;
}

const ROLE_TITLES: Record<string, string> = {
  administrator: "Operations command center",
  principal: "Leadership briefing",
  hod: "Departmental oversight",
  teacher: "Daily teaching desk",
  student: "My academic ledger",
  parent: "Family academic workspace"
};

export function WorkspaceHomePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedRole, setSelectedRole] = useState<string>(user?.roles[0] ?? "student");
  const [selectedChildId, setSelectedChildId] = useState<string>("");

  const activeRole = user?.roles.includes(selectedRole as any)
    ? selectedRole
    : user?.roles[0] ?? "student";

  const params = new URLSearchParams();
  params.set("role", activeRole);
  if (activeRole === "parent" && selectedChildId) {
    params.set("studentId", selectedChildId);
  }

  const dashboardQuery = useQuery({
    queryKey: ["v1", "analytics", "dashboard", activeRole, activeRole === "parent" ? selectedChildId : "self"],
    queryFn: () => apiV1<DashboardPayload>(`/analytics/dashboard?${params.toString()}`),
    enabled: Boolean(user && !user.mfaEnrollmentRequired)
  });

  const handleChildSwitch = (nextId: string) => {
    // Immediately purge previous child's cached dashboard payload so data never flashes across children
    queryClient.removeQueries({ queryKey: ["v1", "analytics", "dashboard", "parent"] });
    setSelectedChildId(nextId);
  };

  if (user?.mfaEnrollmentRequired) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-warning/40 bg-warning-soft p-6 max-w-xl space-y-2">
        <h1 className="font-display text-[1.45rem] font-medium text-warning m-0">MFA enrollment required</h1>
        <p className="text-[0.9rem] text-text-muted m-0">
          Administrator policy requires TOTP two-factor authentication before accessing institutional dashboards. Open Account &amp; sessions to complete setup.
        </p>
      </div>
    );
  }

  const payload = dashboardQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[0.8rem] uppercase tracking-[0.07em] text-text-muted m-0">
            {payload?.institution ? `${payload.institution.name} · ${payload.institution.type}` : "Scholia Academic OS"}
          </p>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] mt-1 m-0">
            {ROLE_TITLES[activeRole] ?? "Workspace"}
          </h1>
          <p className="text-[0.92rem] text-text-muted mt-1 m-0">
            Welcome, {user?.fullName}. Showing real authorized records only.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="accent">{activeRole}</StatusBadge>
          {payload?.institution && <StatusBadge tone="neutral">{payload.institution.code}</StatusBadge>}
        </div>
      </div>

      {user && user.roles.length > 1 && (
        <Tabs
          ariaLabel="Switch role dashboard"
          value={activeRole}
          onChange={setSelectedRole}
          options={user.roles.map((r) => ({ id: r, label: r.charAt(0).toUpperCase() + r.slice(1) }))}
        />
      )}

      {dashboardQuery.isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : dashboardQuery.isError ? (
        <div role="alert" className="rounded-[var(--radius-lg)] border border-danger/40 bg-danger-soft p-5 text-danger text-[0.9rem]">
          {(dashboardQuery.error as Error).message}
        </div>
      ) : payload?.dashboard ? (
        <>
          {payload.dashboard.kind === "administrator" && <AdminDashboard data={payload.dashboard} />}
          {payload.dashboard.kind === "principal" && <PrincipalDashboard data={payload.dashboard} />}
          {payload.dashboard.kind === "hod" && <HodDashboard data={payload.dashboard} />}
          {payload.dashboard.kind === "teacher" && <TeacherDashboard data={payload.dashboard} />}
          {(payload.dashboard.kind === "student" || payload.dashboard.kind === "parent") && (
            <StudentOrParentDashboard
              data={payload.dashboard}
              isParent={payload.dashboard.kind === "parent"}
              onSelectChild={handleChildSwitch}
            />
          )}
          <p className="text-[0.78rem] text-text-subtle m-0">
            Metric definitions: {payload.metricDefinitions.attendanceRate} {payload.metricDefinitions.publishedPerformance}
          </p>
        </>
      ) : null}
    </div>
  );
}
