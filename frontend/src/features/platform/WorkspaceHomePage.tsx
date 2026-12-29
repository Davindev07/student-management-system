import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { readWorkspacePrefs } from "../../lib/workspacePrefs";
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
    // Immediately purge previous child's cached dashboard & action-center payload
    queryClient.removeQueries({ queryKey: ["v1", "analytics", "dashboard", "parent"] });
    queryClient.removeQueries({ queryKey: ["v1", "workspace", "action-center"] });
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
  const recentPages = readWorkspacePrefs(user?.id, payload?.institution?.id).recents.filter(
    (r) => r.to !== "/platform"
  );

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

      {recentPages.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-[0.8rem]">
          <span className="inline-flex items-center gap-1 text-text-subtle">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Recent:
          </span>
          {recentPages.slice(0, 4).map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="px-2.5 py-1 rounded-[var(--radius-pill)] border border-border bg-surface text-text-muted hover:text-text hover:border-accent no-underline transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}

      {activeRole === "administrator" && payload?.dashboard?.kind === "administrator" && (
        <section
          aria-label="Institution onboarding checklist"
          className="rounded-[var(--radius-xl)] border border-border bg-surface p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-[0.95rem] font-semibold text-text m-0">
              Institution onboarding checklist
            </h2>
            <span className="text-[0.78rem] text-text-subtle">
              Quick links to configure your workspace
            </span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-[0.83rem]">
            {[
              { label: "Academic structure", to: "/platform/academics" },
              { label: "Faculty & teaching", to: "/platform/faculty" },
              { label: "Students & enrollment", to: "/platform/students" },
              { label: "Guardian links", to: "/platform/guardians" },
              { label: "Invitations & MFA", to: "/platform/users" }
            ].map((step) => (
              <Link
                key={step.to}
                to={step.to}
                className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border-subtle bg-bg/70 px-3 py-2.5 text-text hover:border-accent no-underline transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent-text shrink-0" aria-hidden="true" />
                  <span className="truncate">{step.label}</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-text-subtle shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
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
