import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  Clock,
  FileBarChart2,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  UserCog,
  Users,
  UsersRound,
  X
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { PLATFORM_ROLES, type PlatformRole } from "../types/academic";
import { BrandMark } from "../components/ui/BrandMark";
import { CommandPalette } from "../components/ui/CommandPalette";
import { StatusBadge } from "../components/ui/Surface";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { Skeleton } from "../components/ui/Feedback";
import { UnauthorizedPage } from "../features/auth/UnauthorizedPage";
import { cn } from "../lib/utils";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: PlatformRole[];
  section: "operations" | "people" | "system";
  end?: boolean;
}

const ALL_ROLES: PlatformRole[] = ["administrator", "principal", "hod", "teacher", "student", "parent"];

const PLATFORM_NAV: NavItem[] = [
  { to: "/platform", label: "Workspace", icon: LayoutDashboard, roles: ALL_ROLES, section: "operations", end: true },
  { to: "/platform/attendance", label: "Attendance", icon: CalendarCheck2, roles: ALL_ROLES, section: "operations" },
  { to: "/platform/timetable", label: "Timetable", icon: Clock, roles: ALL_ROLES, section: "operations" },
  { to: "/platform/assessments", label: "Exams & marks", icon: FileSpreadsheet, roles: ALL_ROLES, section: "operations" },
  { to: "/platform/assignments", label: "Assignments", icon: BookOpen, roles: ALL_ROLES, section: "operations" },
  { to: "/platform/leaves", label: "Leave requests", icon: Calendar, roles: ALL_ROLES, section: "operations" },
  { to: "/platform/notices", label: "Notices", icon: Bell, roles: ALL_ROLES, section: "operations" },
  { to: "/platform/calendar", label: "Calendar", icon: Calendar, roles: ALL_ROLES, section: "operations" },
  { to: "/platform/reports", label: "Reports", icon: FileBarChart2, roles: ALL_ROLES, section: "operations" },
  { to: "/platform/students", label: "Students", icon: GraduationCap, roles: ALL_ROLES, section: "people" },
  { to: "/platform/academics", label: "Structure", icon: Building2, roles: ["administrator", "principal", "hod", "teacher"], section: "people" },
  { to: "/platform/faculty", label: "Faculty", icon: UsersRound, roles: ["administrator", "principal", "hod"], section: "people" },
  { to: "/platform/guardians", label: "Guardians", icon: Users, roles: ["administrator", "principal"], section: "people" },
  { to: "/platform/users", label: "Users & roles", icon: UserCog, roles: ["administrator"], section: "system" },
  { to: "/platform/institution", label: "Institution", icon: ShieldCheck, roles: ["administrator", "principal"], section: "system" },
  { to: "/platform/audit", label: "Audit log", icon: ClipboardList, roles: ["administrator", "principal"], section: "system" },
  { to: "/platform/account", label: "Account & MFA", icon: KeyRound, roles: ALL_ROLES, section: "system" }
];

export function ProtectedPlatformRoute({
  allowedRoles,
  children
}: {
  allowedRoles?: PlatformRole[];
  children: ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg p-8 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full max-w-4xl" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && !user.roles.some((r) => allowedRoles.includes(r))) {
    return (
      <PlatformShell>
        <UnauthorizedPage />
      </PlatformShell>
    );
  }

  return <PlatformShell>{children}</PlatformShell>;
}

export function PlatformShell({ children }: { children: ReactNode }) {
  const { user, institution, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const handleSignOut = async () => {
    navigate("/login", { replace: true, state: null });
    await logout();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const visibleNav = PLATFORM_NAV.filter((item) =>
    user?.roles.some((role) => item.roles.includes(role))
  );

  const sections: Array<{ key: NavItem["section"]; label: string }> = [
    { key: "operations", label: "Academic OS" },
    { key: "people", label: "Records & structure" },
    { key: "system", label: "Administration" }
  ];

  const primaryRoleLabel =
    PLATFORM_ROLES.find((r) => r.id === user?.roles[0])?.shortLabel ?? "User";

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="h-[var(--nav-height)] px-5 flex items-center justify-between border-b border-border-subtle">
        <Link to="/platform" className="no-underline">
          <BrandMark subtitle={institution?.type === "college" ? "College OS" : "School OS"} />
        </Link>
        <button
          type="button"
          className="lg:hidden min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[var(--radius-md)] text-text-muted hover:bg-surface-alt cursor-pointer"
          aria-label="Close navigation"
          onClick={() => setDrawerOpen(false)}
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Scholia Academic OS" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {sections.map((section) => {
          const items = visibleNav.filter((i) => i.section === section.key);
          if (items.length === 0) return null;
          return (
            <div key={section.key} className="space-y-0.5">
              <p className="px-3 mb-1.5 text-[0.73rem] font-medium text-text-subtle">
                {section.label}
              </p>
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md)] text-[0.875rem] font-medium no-underline transition-[background-color,color] duration-[var(--duration-fast)]",
                        isActive
                          ? "bg-accent-soft text-accent-text"
                          : "text-text-muted hover:bg-surface-alt hover:text-text"
                      )
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-border-subtle space-y-1.5">
        <div className="px-3 py-1.5">
          <p className="text-[0.85rem] font-medium text-text truncate">{user?.fullName}</p>
          <p className="text-[0.76rem] text-text-muted truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] text-[0.85rem] font-medium text-danger hover:bg-danger-soft cursor-pointer transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-bg text-text">
      <a href="#platform-main" className="skip-link visually-hidden">
        Skip to workspace content
      </a>

      <aside className="hidden lg:block w-[var(--sidebar-width)] shrink-0 border-r border-border bg-surface sticky top-0 h-screen">
        {sidebar}
      </aside>

      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/45" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-[min(290px,85vw)] h-full bg-surface border-r border-border shadow-[var(--shadow-lg)]">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[var(--nav-height)] bg-bg/95 backdrop-blur-sm border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-text cursor-pointer"
              aria-label="Open navigation"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-[0.92rem] text-text truncate">
                {institution?.name ?? "Scholia Academic OS"}
              </span>
              <StatusBadge tone="accent" className="shrink-0">
                {primaryRoleLabel}
              </StatusBadge>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open global search"
              className="min-h-[38px] px-3 inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface text-text-muted text-[0.82rem] hover:bg-surface-alt hover:text-text cursor-pointer transition-colors"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden md:inline font-mono text-[0.7rem] px-1.5 py-0.5 rounded bg-surface-alt text-text-subtle">
                Ctrl+K
              </kbd>
            </button>
            <ThemeToggle />
          </div>
        </header>

        <main id="platform-main" className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          {children}
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
