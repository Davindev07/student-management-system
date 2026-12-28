import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck, Users } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/Feedback";
import { buttonClasses } from "../../components/ui/Button";
import { cn } from "../../lib/utils";

interface WorkspaceSummary {
  user: {
    id: string;
    fullName: string;
    email: string;
    roles: string[];
    mustChangePassword: boolean;
  };
  institution: {
    id: string;
    name: string;
    code: string;
    type: "school" | "college";
    terminology: { groupPrimary: string; groupSecondary: string; unit: string; track: string };
  } | null;
  sections: {
    overview?: {
      activeUsers: number | null;
      activeStudents: number;
      activeFaculty: number;
      activeGroups: number;
      activeSubjects: number;
      activeGuardianLinks: number;
    };
    hod?: {
      departments: Array<{ _id: string; name: string; code: string }>;
      coordinatedGroups: Array<{ _id: string; label: string; code: string; kind: string }>;
    };
    teacher?: {
      assignments: Array<{
        _id: string;
        subjectId?: { name: string; code: string };
        groupId?: { label: string; code: string; kind: string };
      }>;
    };
    student?: {
      profile: {
        _id: string;
        fullName: string;
        rollNo: string;
        classLabel: string;
        email?: string;
        currentGroupId?: { label: string; code: string; kind: string };
      } | null;
    };
    parent?: {
      linkedChildren: Array<{
        _id: string;
        relationship: string;
        consentStatus: string;
        studentId?: { _id: string; fullName: string; rollNo: string; classLabel: string; isAdult?: boolean };
      }>;
    };
  };
}

export function WorkspaceHomePage() {
  const { user } = useAuth();
  const [selectedChildId, setSelectedChildId] = useState<string>("");

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["v1", "workspace", "summary", user?.id],
    queryFn: () => apiV1<WorkspaceSummary>("/workspace/summary")
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid sm:grid-cols-3 gap-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <ErrorState
        title="Could not load workspace"
        description="Verify the local backend server is running and your session is active."
        onRetry={() => refetch()}
      />
    );
  }

  const { overview, hod, teacher, student, parent } = data.sections;
  const linkedChildren = parent?.linkedChildren ?? [];
  const activeChild =
    linkedChildren.find((c) => c.studentId?._id === selectedChildId) ?? linkedChildren[0];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] leading-tight">
            Welcome, {data.user.fullName}
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            {data.institution?.name ?? "Institution"} ·{" "}
            {data.institution?.type === "college" ? "College configuration" : "School configuration"}
          </p>
        </div>
        <StatusBadge tone="accent">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          {data.user.roles.join(", ")}
        </StatusBadge>
      </div>

      {/* Admin & Principal real institution counts */}
      {overview && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {overview.activeUsers !== null && (
            <Card>
              <CardContent className="py-5">
                <p className="text-[0.84rem] text-text-muted">Active accounts</p>
                <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
                  {overview.activeUsers}
                </p>
                <Link to="/platform/users" className="mt-3 inline-flex items-center gap-1 text-[0.84rem] font-medium text-accent-text no-underline hover:underline">
                  Manage users <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="py-5">
              <p className="text-[0.84rem] text-text-muted">Active students</p>
              <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
                {overview.activeStudents}
              </p>
              <Link to="/platform/students" className="mt-3 inline-flex items-center gap-1 text-[0.84rem] font-medium text-accent-text no-underline hover:underline">
                Open directory <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-5">
              <p className="text-[0.84rem] text-text-muted">Faculty profiles</p>
              <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
                {overview.activeFaculty}
              </p>
              <Link to="/platform/faculty" className="mt-3 inline-flex items-center gap-1 text-[0.84rem] font-medium text-accent-text no-underline hover:underline">
                View faculty <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-5">
              <p className="text-[0.84rem] text-text-muted">Academic groups</p>
              <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
                {overview.activeGroups}
              </p>
              <Link to="/platform/academics" className="mt-3 inline-flex items-center gap-1 text-[0.84rem] font-medium text-accent-text no-underline hover:underline">
                Structure <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-5">
              <p className="text-[0.84rem] text-text-muted">Subjects</p>
              <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
                {overview.activeSubjects}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-5">
              <p className="text-[0.84rem] text-text-muted">Active guardian links</p>
              <p className="font-display text-[2rem] font-medium tabular-nums mt-1 leading-none">
                {overview.activeGuardianLinks}
              </p>
              <Link to="/platform/guardians" className="mt-3 inline-flex items-center gap-1 text-[0.84rem] font-medium text-accent-text no-underline hover:underline">
                Review links <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        </div>
      )}

      {/* HOD scoped view */}
      {hod && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.25rem] font-medium">Assigned academic scope</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            {hod.departments.length === 0 && hod.coordinatedGroups.length === 0 ? (
              <EmptyState
                title="No departments or groups assigned yet"
                description="Ask your institution administrator to link your account as HOD or group coordinator."
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {hod.departments.map((dept) => (
                  <div key={dept._id} className="rounded-[var(--radius-md)] border border-border-subtle bg-bg p-4">
                    <p className="font-mono text-[0.75rem] text-accent-text">{dept.code}</p>
                    <p className="font-medium text-text mt-1">{dept.name}</p>
                  </div>
                ))}
                {hod.coordinatedGroups.map((g) => (
                  <div key={g._id} className="rounded-[var(--radius-md)] border border-border-subtle bg-bg p-4">
                    <p className="font-mono text-[0.75rem] text-accent-text">{g.code} · {g.kind}</p>
                    <p className="font-medium text-text mt-1">{g.label}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Teacher assignments */}
      {teacher && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.25rem] font-medium">Teaching assignments</h2>
            <Link to="/platform/students" className={buttonClasses("outline", "sm")}>
              Assigned students
            </Link>
          </CardHeader>
          <CardContent>
            {teacher.assignments.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="w-5 h-5" aria-hidden="true" />}
                title="No teaching assignments yet"
                description="Once an administrator links subjects and cohorts to your faculty profile, they will appear here."
              />
            ) : (
              <ul className="grid sm:grid-cols-2 gap-3 list-none p-0 m-0">
                {teacher.assignments.map((a) => (
                  <li key={a._id} className="rounded-[var(--radius-md)] border border-border-subtle bg-bg p-4">
                    <p className="font-medium text-text">{a.subjectId?.name ?? "Subject"}</p>
                    <p className="text-[0.84rem] text-text-muted mt-0.5">
                      <span className="font-mono">{a.subjectId?.code}</span> · {a.groupId?.label}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* Student own profile */}
      {student && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.25rem] font-medium">My enrollment profile</h2>
          </CardHeader>
          <CardContent>
            {!student.profile ? (
              <EmptyState
                icon={<GraduationCap className="w-5 h-5" aria-hidden="true" />}
                title="Profile not linked yet"
                description="Contact your institution administrator to connect your student profile to this login account."
              />
            ) : (
              <dl className="grid sm:grid-cols-2 gap-4 m-0">
                <div>
                  <dt className="text-[0.82rem] text-text-muted">Full name</dt>
                  <dd className="font-medium text-text m-0">{student.profile.fullName}</dd>
                </div>
                <div>
                  <dt className="text-[0.82rem] text-text-muted">Roll number</dt>
                  <dd className="font-mono text-text tabular-nums m-0">{student.profile.rollNo}</dd>
                </div>
                <div>
                  <dt className="text-[0.82rem] text-text-muted">Current group</dt>
                  <dd className="font-medium text-text m-0">{student.profile.classLabel}</dd>
                </div>
                <div>
                  <dt className="text-[0.82rem] text-text-muted">Email</dt>
                  <dd className="text-text m-0">{student.profile.email || data.user.email}</dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>
      )}

      {/* Parent linked children switcher */}
      {parent && (
        <Card>
          <CardHeader>
            <h2 className="font-display text-[1.25rem] font-medium">Authorized linked children</h2>
            <StatusBadge tone="secondary">Consent enforced</StatusBadge>
          </CardHeader>
          <CardContent>
            {linkedChildren.length === 0 ? (
              <EmptyState
                icon={<Users className="w-5 h-5" aria-hidden="true" />}
                title="No authorized student links"
                description="Only verified, active guardian relationships appear here. Adult college student links also require explicit consent."
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Switch linked child">
                  {linkedChildren.map((link) => {
                    const st = link.studentId!;
                    const selected = activeChild?.studentId?._id === st._id;
                    return (
                      <button
                        key={link._id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setSelectedChildId(st._id)}
                        className={cn(
                          "min-h-[40px] px-4 rounded-[var(--radius-md)] border text-[0.875rem] font-medium cursor-pointer transition-colors",
                          selected
                            ? "bg-accent text-accent-foreground border-transparent"
                            : "bg-bg text-text border-border-strong hover:bg-surface-alt"
                        )}
                      >
                        {st.fullName}
                      </button>
                    );
                  })}
                </div>

                {activeChild?.studentId && (
                  <div className="rounded-[var(--radius-lg)] border border-border-subtle bg-bg p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display text-[1.35rem] font-medium">
                        {activeChild.studentId.fullName}
                      </h3>
                      <span className="font-mono text-[0.8rem] text-accent-text tabular-nums">
                        {activeChild.studentId.rollNo}
                      </span>
                    </div>
                    <p className="text-[0.9rem] text-text-muted mt-1">
                      {activeChild.studentId.classLabel} · Relationship: {activeChild.relationship}
                    </p>
                    <p className="text-[0.82rem] text-text-subtle mt-3">
                      Attendance, marks, assignments, and official notice feeds unlock in Phases 3
                      and 4.
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
