import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { readWorkspacePrefs } from "../../lib/workspacePrefs";
import { PLATFORM_ROLES } from "../../types/academic";
import { buttonClasses } from "../../components/ui/Button";
import { HelpLink } from "../../components/ui/HelpLink";
import { Tabs } from "../../components/ui/Tabs";
import { Skeleton } from "../../components/ui/Feedback";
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
  administrator: "Operations overview",
  principal: "Leadership briefing",
  hod: "Departmental oversight",
  teacher: "Daily teaching desk",
  student: "My academic workspace",
  parent: "Family academic workspace"
};

function formatRoleLabel(role: string): string {
  return PLATFORM_ROLES.find((r) => r.id === role)?.label ?? role;
}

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
    // Immediately purge previous child's cached dashboard & action-center payload
    queryClient.removeQueries({ queryKey: ["v1", "analytics", "dashboard", "parent"] });
    queryClient.removeQueries({ queryKey: ["v1", "workspace", "action-center"] });
    setSelectedChildId(nextId);
  };

  if (user?.mfaEnrollmentRequired) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-warning/40 bg-warning-soft p-6 max-w-xl space-y-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-[1.45rem] font-medium text-warning m-0">
            Two-factor setup required
          </h1>
          <p className="text-[0.92rem] text-text m-0 leading-relaxed">
            Administrator policy requires an authenticator app before you can open institutional
            dashboards. Setup takes about one minute and runs privately in your browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/platform/account" className={buttonClasses("primary", "sm")}>
            Set up authenticator app
          </Link>
          <HelpLink topic="shared-mfa" label="How MFA works" />
        </div>
      </div>
    );
  }

  const payload = dashboardQuery.data;
  const recentPages = readWorkspacePrefs(user?.id, payload?.institution?.id).recents.filter(
    (r) => r.to !== "/platform"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[0.8rem] uppercase tracking-[0.07em] text-text-muted m-0">
            {payload?.institution
              ? `${payload.institution.name} · ${payload.institution.type === "college" ? "College" : "School"}`
              : "Scholia Academic OS"}
          </p>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] mt-1 m-0">
            {ROLE_TITLES[activeRole] ?? "Workspace"}
          </h1>
          <p className="text-[0.92rem] text-text-muted mt-1 m-0">
            Welcome back, {user?.fullName}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[0.74rem] uppercase tracking-[0.06em] text-text-subtle">
            <span className="text-accent-text">{formatRoleLabel(activeRole)}</span>
            {payload?.institution && (
              <>
                <span aria-hidden="true" className="text-border-strong">·</span>
                <span>{payload.institution.code}</span>
              </>
            )}
          </div>
          <HelpLink topic={`role-${activeRole}`} label="Role guide" />
        </div>
      </div>

      {user && user.roles.length > 1 && (
        <Tabs
          ariaLabel="Switch role dashboard"
          value={activeRole}
          onChange={setSelectedRole}
          options={user.roles.map((r) => ({ id: r, label: formatRoleLabel(r) }))}
        />
      )}

      {recentPages.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8rem] text-text-subtle">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Recent:
          </span>
          {recentPages.slice(0, 4).map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="text-text-muted hover:text-accent-text underline-offset-4 hover:underline no-underline transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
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
