import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Database,
  GraduationCap,
  Home,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Users,
  X
} from "lucide-react";
import { BrandMark } from "../components/ui/BrandMark";
import { ThemeToggle } from "../components/ui/ThemeToggle";
import { StatusBadge } from "../components/ui/Surface";
import { isSampleModeEnabled, setSampleModeEnabled } from "../lib/api";
import { PLATFORM_ROLES, type PlatformRole } from "../types/academic";
import { cn } from "../lib/utils";

interface AppShellProps {
  children: ReactNode;
  onModeChange?: () => void;
}

const ACTIVE_NAV = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/students", label: "Students", icon: Users, end: false },
  { to: "/add", label: "Add student", icon: Plus, end: true }
];

const PLANNED_NAV = [
  { label: "Attendance", phase: "Available", icon: CalendarDays },
  { label: "Academics", phase: "Available", icon: BookOpen },
  { label: "Exams & marks", phase: "Available", icon: GraduationCap },
  { label: "Notices & family", phase: "Available", icon: MessageSquare },
  { label: "Institution setup", phase: "Available", icon: Settings }
];

export function AppShell({ children, onModeChange }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [previewRole, setPreviewRole] = useState<PlatformRole>("administrator");
  const [sampleMode, setSampleMode] = useState(() => isSampleModeEnabled());

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const toggleSampleMode = () => {
    const next = !sampleMode;
    setSampleModeEnabled(next);
    setSampleMode(next);
    onModeChange?.();
    window.dispatchEvent(new Event("scholia-data-mode-change"));
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-[var(--nav-height)] px-5 flex items-center justify-between border-b border-border-subtle">
        <Link to="/" className="no-underline">
          <BrandMark subtitle="Workspace" />
          <span className="visually-hidden"> — Return to home page</span>
        </Link>
        <button
          type="button"
          className="lg:hidden min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[var(--radius-md)] text-text-muted hover:bg-surface-alt cursor-pointer"
          aria-label="Close navigation drawer"
          onClick={() => setSidebarOpen(false)}
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <nav aria-label="Workspace" className="space-y-1">
          <p className="px-3 mb-2 text-[0.75rem] font-medium text-text-subtle">
            Active modules
          </p>
          {ACTIVE_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--radius-md)] text-[0.9rem] font-medium no-underline transition-[background-color,color] duration-[var(--duration-fast)]",
                    isActive
                      ? "bg-accent-soft text-accent-text"
                      : "text-text-muted hover:bg-surface-alt hover:text-text"
                  )
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-1 pt-4 border-t border-border-subtle">
          <p className="px-3 mb-2 text-[0.75rem] font-medium text-text-subtle">
            Planned navigation
          </p>
          {PLANNED_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                aria-disabled="true"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-md)] text-[0.875rem] text-text-subtle"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0 opacity-70" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="font-mono text-[0.7rem] shrink-0">{item.phase}</span>
              </div>
            );
          })}
        </div>

        {/* Role preview switcher — clearly marked as UI preview only */}
        <div className="pt-4 border-t border-border-subtle px-2">
          <label
            htmlFor="role-preview-select"
            className="block text-[0.75rem] font-medium text-text-subtle mb-1.5"
          >
            Role layout preview (UI only)
          </label>
          <select
            id="role-preview-select"
            value={previewRole}
            onChange={(event) => setPreviewRole(event.target.value as PlatformRole)}
            className="w-full min-h-[38px] px-2.5 rounded-[var(--radius-md)] border border-border-strong bg-bg text-text text-[0.84rem]"
          >
            {PLATFORM_ROLES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[0.75rem] text-text-subtle leading-snug">
            Preview selector only—actual permissions are enforced on the server.
          </p>
        </div>
      </div>

      <div className="p-3 border-t border-border-subtle">
        <Link
          to="/"
          className="flex items-center justify-between px-3 py-2 rounded-[var(--radius-md)] text-[0.875rem] font-medium text-text-muted hover:text-text hover:bg-surface-alt no-underline"
        >
          <span className="inline-flex items-center gap-2">
            <Home className="w-4 h-4" aria-hidden="true" />
            Public overview
          </span>
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-bg text-text">
      <a href="#workspace-main" className="skip-link visually-hidden">
        Skip to workspace content
      </a>

      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-[var(--sidebar-width)] shrink-0 border-r border-border bg-surface sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/45"
            aria-hidden="true"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[min(290px,85vw)] h-full bg-surface border-r border-border shadow-[var(--shadow-lg)]">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[var(--nav-height)] bg-bg/95 backdrop-blur-sm border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-text cursor-pointer"
              aria-label="Open workspace navigation"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <StatusBadge tone={sampleMode ? "warning" : "info"} className="whitespace-nowrap">
                <Database className="w-3 h-3 shrink-0" aria-hidden="true" />
                {sampleMode ? (
                  <>
                    <span className="sm:hidden">Sample data</span>
                    <span className="hidden sm:inline">Sample data (local browser)</span>
                  </>
                ) : (
                  "Local API mode"
                )}
              </StatusBadge>
              <span className="hidden sm:inline text-[0.8rem] text-text-muted truncate">
                Preview: {PLATFORM_ROLES.find((r) => r.id === previewRole)?.shortLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleSampleMode}
              className="min-h-[38px] px-3 rounded-[var(--radius-md)] border border-border-strong bg-surface text-text text-[0.8rem] font-medium hover:bg-surface-alt cursor-pointer transition-colors whitespace-nowrap"
            >
              {sampleMode ? "Use local API" : "Try sample data"}
            </button>
            <ThemeToggle />
          </div>
        </header>

        <main id="workspace-main" className="flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
