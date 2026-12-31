import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, RotateCcw, Search } from "lucide-react";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button, buttonClasses } from "../../components/ui/Button";
import { SoundControlsPopover } from "../../components/ui/SoundControlsPopover";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { Tabs } from "../../components/ui/Tabs";
import { HorizontalBarChart, SparklineTrend } from "../../components/ui/Charts";
import { usePreferences } from "../../context/PreferencesContext";
import { cn } from "../../lib/utils";

type DemoRole = "administrator" | "principal" | "hod" | "teacher" | "student" | "parent";
type InstitutionMode = "school" | "college";
type AttStatus = "present" | "absent" | "late";

interface DemoAttendanceRow {
  student: string;
  rollNo: string;
  status: AttStatus;
  termPct: number;
  remark: string;
}

interface DemoLeaveRow {
  id: string;
  student: string;
  cohort: string;
  dates: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
}

interface DemoState {
  institutionName: string;
  termLabel: string;
  cohortLabel: string;
  periodLabel: string;
  attendance: DemoAttendanceRow[];
  leaves: DemoLeaveRow[];
  groups: Array<{ label: string; value: number; meta?: string }>;
  schedule: Array<{ time: string; slot: string; room: string }>;
  alerts: string[];
}

function initialDemoState(mode: InstitutionMode): DemoState {
  if (mode === "college") {
    return {
      institutionName: "Northbridge Institute of Technology",
      termLabel: "Academic Year 2026–27 · Odd Semester",
      cohortLabel: "B.Tech CSE · Sem V · Lab Batch A2",
      periodLabel: "Lecture 03 · Data Structures (CS-301)",
      attendance: [
        { student: "Aarav Kulkarni", rollNo: "CSE24-011", status: "present", termPct: 93, remark: "On time" },
        { student: "Meera Nair", rollNo: "CSE24-014", status: "present", termPct: 96, remark: "Lab sheet submitted" },
        { student: "Rohan Deshmukh", rollNo: "CSE24-019", status: "absent", termPct: 74, remark: "Leave awaiting HOD" },
        { student: "Zoya Siddiqui", rollNo: "CSE24-024", status: "late", termPct: 87, remark: "Arrived 10:12" },
        { student: "Ananya Iyer", rollNo: "CSE24-028", status: "present", termPct: 91, remark: "—" },
        { student: "Devansh Patel", rollNo: "CSE24-031", status: "present", termPct: 89, remark: "—" }
      ],
      leaves: [
        { id: "l1", student: "Rohan Deshmukh", cohort: "CSE Sem V · A2", dates: "Dec 29 – Dec 30", reason: "Medical appointment", status: "pending" },
        { id: "l2", student: "Ananya Iyer", cohort: "CSE Sem V · A2", dates: "Dec 22", reason: "Inter-college symposium", status: "approved" }
      ],
      groups: [
        { label: "CSE Sem V · A2", value: 91.4, meta: "62 students" },
        { label: "ECE Sem III · B1", value: 84.2, meta: "58 students" },
        { label: "ME Sem VII · A1", value: 72.8, meta: "54 students" }
      ],
      schedule: [
        { time: "09:00", slot: "Operating Systems · CS-303", room: "LH-204" },
        { time: "10:00", slot: "Data Structures · CS-301", room: "Lab B2" },
        { time: "11:30", slot: "Discrete Math · MA-205", room: "LH-108" }
      ],
      alerts: [
        "ME Sem VII · A1 dipped below 75% attendance threshold.",
        "CS-301 internal marks awaiting HOD publication approval."
      ]
    };
  }
  return {
    institutionName: "Willowbrook Public School",
    termLabel: "Academic Year 2026–27 · Term III",
    cohortLabel: "Grade 10 · Section B · Homeroom",
    periodLabel: "Period 02 · Mathematics",
    attendance: [
      { student: "Kabir Menon", rollNo: "10B-01", status: "present", termPct: 96, remark: "—" },
      { student: "Diya Sharma", rollNo: "10B-04", status: "present", termPct: 91, remark: "Worksheet checked" },
      { student: "Ishaan Verma", rollNo: "10B-07", status: "absent", termPct: 82, remark: "Guardian leave open" },
      { student: "Sana Patel", rollNo: "10B-12", status: "present", termPct: 98, remark: "—" },
      { student: "Neha Rao", rollNo: "10B-15", status: "present", termPct: 94, remark: "—" },
      { student: "Rohan Iyer", rollNo: "10B-19", status: "late", termPct: 88, remark: "School bus delay" }
    ],
    leaves: [
      { id: "s1", student: "Ishaan Verma", cohort: "Grade 10 · B", dates: "Dec 29 – Dec 31", reason: "Family travel", status: "pending" },
      { id: "s2", student: "Neha Rao", cohort: "Grade 10 · B", dates: "Dec 19", reason: "Fever recovery", status: "approved" }
    ],
    groups: [
      { label: "Grade 10 · A", value: 94.0, meta: "34 students" },
      { label: "Grade 10 · B", value: 88.5, meta: "32 students" },
      { label: "Grade 9 · C", value: 81.2, meta: "35 students" }
    ],
    schedule: [
      { time: "08:30", slot: "Homeroom & assembly", room: "Rm 204" },
      { time: "09:15", slot: "Mathematics · Unit 7", room: "Rm 204" },
      { time: "10:15", slot: "Physics Lab", room: "Sci-02" }
    ],
    alerts: [
      "Grade 10 · B has 1 guardian leave awaiting homeroom review.",
      "Term III Mathematics draft marks ready for coordinator sign-off."
    ]
  };
}

const ROLE_OPTIONS: Array<{ id: DemoRole; label: string; code: string }> = [
  { id: "administrator", label: "Administrator", code: "01" },
  { id: "principal", label: "Principal", code: "02" },
  { id: "hod", label: "HOD / Coordinator", code: "03" },
  { id: "teacher", label: "Teacher / Faculty", code: "04" },
  { id: "student", label: "Student", code: "05" },
  { id: "parent", label: "Parent / Guardian", code: "06" }
];

function statusButtonClass(active: boolean, tone: AttStatus): string {
  if (!active) {
    return "min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[30px] px-2 font-mono text-[0.75rem] border border-border-subtle bg-transparent text-text-muted hover:text-text hover:bg-surface-alt cursor-pointer rounded-[var(--radius-sm)] transition-colors";
  }
  if (tone === "present") {
    return "min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[30px] px-2 font-mono text-[0.75rem] font-semibold border border-success bg-success text-[var(--on-success)] cursor-pointer rounded-[var(--radius-sm)]";
  }
  if (tone === "late") {
    return "min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[30px] px-2 font-mono text-[0.75rem] font-semibold border border-warning bg-warning text-[var(--on-warning)] cursor-pointer rounded-[var(--radius-sm)]";
  }
  return "min-w-[36px] min-h-[36px] sm:min-w-[32px] sm:min-h-[30px] px-2 font-mono text-[0.75rem] font-semibold border border-danger bg-danger text-[var(--on-danger)] cursor-pointer rounded-[var(--radius-sm)]";
}

/**
 * Isolated browser-local interactive Academic OS preview across all 6 roles.
 * ZERO network calls, ZERO auth sessions, ZERO production database contact.
 */
export function DemoPage() {
  const { playCue } = usePreferences();
  const [mode, setMode] = useState<InstitutionMode>("school");
  const [role, setRole] = useState<DemoRole>("teacher");
  const [childIdx, setChildIdx] = useState(0);
  const [search, setSearch] = useState("");
  const [state, setState] = useState(() => initialDemoState("school"));

  const switchMode = (next: InstitutionMode) => {
    setMode(next);
    setChildIdx(0);
    setSearch("");
    setState(initialDemoState(next));
    playCue("toggle");
  };

  const resetDemo = () => {
    setChildIdx(0);
    setSearch("");
    setState(initialDemoState(mode));
    playCue("toggle");
  };

  const setAttendanceStatus = (rollNo: string, status: AttStatus) => {
    setState((prev) => ({
      ...prev,
      attendance: prev.attendance.map((r) => (r.rollNo === rollNo ? { ...r, status } : r))
    }));
    playCue("toggle");
  };

  const decideLeave = (id: string, status: DemoLeaveRow["status"]) => {
    setState((prev) => ({
      ...prev,
      leaves: prev.leaves.map((l) => (l.id === id ? { ...l, status } : l))
    }));
    playCue("confirm");
  };

  const presentCount = state.attendance.filter((r) => r.status !== "absent").length;
  const absentCount = state.attendance.filter((r) => r.status === "absent").length;
  const lateCount = state.attendance.filter((r) => r.status === "late").length;
  const liveAttPct = Math.round((presentCount / state.attendance.length) * 100);
  const pendingLeaves = state.leaves.filter((l) => l.status === "pending").length;

  const filteredRoster = state.attendance.filter(
    (r) =>
      r.student.toLowerCase().includes(search.trim().toLowerCase()) ||
      r.rollNo.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      {/* Persistent compact app top bar */}
      <header className="sticky top-0 z-30 header-frosted border-b border-border px-3 sm:px-6 h-[var(--nav-height)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link to="/" className="no-underline shrink-0" aria-label="Scholia home">
            <span className="sm:hidden"><BrandMark /></span>
            <span className="hidden sm:inline-flex"><BrandMark subtitle="Workspace" /></span>
          </Link>
          <span className="hidden md:inline-block h-5 w-px bg-border" aria-hidden="true" />
          <span className="hidden md:inline text-[0.82rem] text-text-muted truncate">
            {state.institutionName}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Button
            size="sm"
            variant="ghost"
            onClick={resetDemo}
            aria-label="Reset demo state"
            className="hidden sm:inline-flex px-2.5"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Reset</span>
          </Button>
          <SoundControlsPopover />
          <ThemeToggle />
          <Link
            to="/help"
            className={buttonClasses("ghost", "sm", "hidden sm:inline-flex whitespace-nowrap px-2.5")}
          >
            Help
          </Link>
          <Link to="/" className={buttonClasses("ghost", "sm", "hidden md:inline-flex whitespace-nowrap")}>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Home
          </Link>
          <Link to="/login" className={buttonClasses("primary", "sm", "whitespace-nowrap px-3")}>
            Sign in
          </Link>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Left Role Switch Rail — responsive grid on mobile so all 6 roles stay visible */}
        <aside
          aria-label="Workspace roles"
          className="lg:w-[228px] lg:shrink-0 border-b lg:border-b-0 lg:border-r border-border bg-surface/70 p-3 lg:p-4"
        >
          <div className="mb-2 lg:mb-4 px-1 lg:px-2 flex items-center justify-between gap-2">
            <p className="font-mono text-[0.7rem] uppercase tracking-[0.07em] text-text-subtle m-0">
              Preview as role
            </p>
            <div className="flex sm:hidden items-center gap-3 text-[0.8rem]">
              <button
                type="button"
                onClick={resetDemo}
                className="inline-flex items-center gap-1 text-text-muted hover:text-text bg-transparent border-0 p-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>
              <Link to="/help" className="font-medium text-accent-text hover:underline no-underline">
                Help
              </Link>
            </div>
          </div>
          <nav className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-col gap-1">
            {ROLE_OPTIONS.map((opt) => {
              const active = opt.id === role;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (opt.id !== role) playCue("toggle");
                    setRole(opt.id);
                  }}
                  aria-pressed={active}
                  className={cn(
                    "min-h-[40px] lg:w-full text-left flex items-center gap-2 px-2.5 lg:px-3 py-2 rounded-[var(--radius-sm)] text-[0.82rem] lg:text-[0.85rem] cursor-pointer transition-colors border-l-2",
                    active
                      ? "border-accent bg-accent-soft/75 text-text font-medium"
                      : "border-transparent text-text-muted hover:text-text hover:bg-surface-alt/60 bg-transparent"
                  )}
                >
                  <span className="hidden sm:inline font-mono text-[0.72rem] text-accent-text tabular-nums shrink-0">{opt.code}</span>
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block mt-6 pt-5 border-t border-border-subtle px-2 space-y-2.5 text-[0.78rem] text-text-subtle">
            <p className="m-0 font-mono uppercase tracking-[0.05em]">Preview mode</p>
            <p className="m-0 leading-relaxed">
              Fictional data runs in your browser only—no account or server calls.
            </p>
            <Link
              to="/register?mode=sample"
              className="inline-block font-medium text-accent-text hover:underline no-underline"
            >
              Launch sample workspace →
            </Link>
          </div>
        </aside>

        {/* Main Operational Canvas */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7 space-y-6">
          {/* Context strip with School <-> College morph */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div className="min-w-0">
              <p className="font-mono text-[0.74rem] text-text-subtle m-0 break-words leading-snug">
                {state.termLabel} · {state.cohortLabel}
              </p>
              <h1 className="font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium tracking-[-0.02em] m-0 mt-1">
                {ROLE_OPTIONS.find((r) => r.id === role)?.label} workspace
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Tabs<InstitutionMode>
                ariaLabel="Institution structure"
                value={mode}
                onChange={switchMode}
                options={[
                  { id: "school", label: "School" },
                  { id: "college", label: "College" }
                ]}
              />
            </div>
          </div>

          <div className="lg:hidden flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-3.5 py-2.5 text-[0.82rem]">
            <span className="text-text-muted">Want to save edits in a private sandbox?</span>
            <Link
              to="/register?mode=sample"
              className="font-medium text-accent-text hover:underline no-underline whitespace-nowrap"
            >
              Try sample workspace →
            </Link>
          </div>

          {/* Unified Hairline KPI Ledger Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-b border-border bg-surface/60">
            <div className="px-4 py-3 border-r border-b lg:border-b-0 border-border-subtle">
              <p className="font-mono text-[0.7rem] uppercase tracking-[0.05em] text-text-subtle m-0">
                Today&apos;s register
              </p>
              <p className="font-display text-[1.55rem] font-medium tabular-nums m-0 mt-0.5">
                {liveAttPct}%
              </p>
              <p className="text-[0.7rem] text-text-subtle m-0 mt-0.5">Late counted as attended</p>
            </div>
            <div className="px-4 py-3 lg:border-r border-b lg:border-b-0 border-border-subtle">
              <p className="font-mono text-[0.7rem] uppercase tracking-[0.05em] text-text-subtle m-0">
                Present / Late / Absent
              </p>
              <p className="font-mono text-[1rem] font-semibold tabular-nums m-0 mt-2 text-text">
                {presentCount - lateCount} · {lateCount} · {absentCount}
              </p>
            </div>
            <div className="px-4 py-3 border-r border-border-subtle">
              <p className="font-mono text-[0.7rem] uppercase tracking-[0.05em] text-text-subtle m-0">
                Pending leaves
              </p>
              <p className="font-display text-[1.55rem] font-medium tabular-nums m-0 mt-0.5">
                {pendingLeaves}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="font-mono text-[0.7rem] uppercase tracking-[0.05em] text-text-subtle m-0">
                Active structure
              </p>
              <p className="text-[0.95rem] font-medium capitalize m-0 mt-2 text-accent-text">
                {mode === "school" ? "Standard / Section" : "Dept / Sem / Batch"}
              </p>
            </div>
          </div>

          <div className="grid xl:grid-cols-12 gap-6 items-start">
            {/* Primary Workspace Panel */}
            <div className="xl:col-span-8 min-w-0 space-y-6">
              {role === "teacher" && (
                <section aria-label="Period attendance register" className="border border-border bg-surface">
                  <div className="px-4 py-3 bg-surface-alt/60 border-b border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-[0.95rem] font-semibold text-text m-0">{state.periodLabel}</h2>
                      <p className="text-[0.78rem] text-text-muted m-0">
                        Tap <kbd className="font-mono px-1 border border-border rounded text-[0.7rem]">P</kbd> Present ·{" "}
                        <kbd className="font-mono px-1 border border-border rounded text-[0.7rem]">L</kbd> Late ·{" "}
                        <kbd className="font-mono px-1 border border-border rounded text-[0.7rem]">A</kbd> Absent
                      </p>
                    </div>
                    <label className="relative flex items-center">
                      <Search className="w-3.5 h-3.5 text-text-subtle absolute left-2.5 pointer-events-none" aria-hidden="true" />
                      <input
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Filter roll or name"
                        aria-label="Filter student roster"
                        className="h-[34px] pl-8 pr-3 rounded-[var(--radius-sm)] border border-border bg-bg text-[0.84rem] text-text w-full sm:w-[190px]"
                      />
                    </label>
                  </div>

                  <div className="table-scroll">
                    <table className="w-full border-collapse text-left text-[0.875rem]">
                      <thead>
                        <tr className="border-b border-border-subtle font-mono text-[0.72rem] uppercase tracking-[0.05em] text-text-subtle">
                          <th scope="col" className="py-2.5 pl-4 pr-2 font-medium">Roll</th>
                          <th scope="col" className="py-2.5 px-2 font-medium">Student</th>
                          <th scope="col" className="hidden sm:table-cell py-2.5 px-2 font-medium text-right">Term</th>
                          <th scope="col" className="hidden sm:table-cell py-2.5 px-2 font-medium">Remark</th>
                          <th scope="col" className="py-2.5 pl-2 pr-4 font-medium text-right">Mark</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-subtle">
                        {filteredRoster.map((row) => (
                          <tr key={row.rollNo} className={row.status === "absent" ? "bg-danger-soft/30" : ""}>
                            <td className="py-2.5 pl-3 sm:pl-4 pr-2 font-mono text-[0.74rem] sm:text-[0.78rem] text-text-subtle tabular-nums whitespace-nowrap">
                              {row.rollNo}
                            </td>
                            <td className="py-2.5 px-2 font-medium text-text">
                              <span className="block whitespace-nowrap">{row.student}</span>
                              <span className="block sm:hidden font-mono text-[0.72rem] text-text-subtle mt-0.5">{row.termPct}%{row.remark !== "\u2014" ? ` \u00b7 ${row.remark}` : ""}</span>
                            </td>
                            <td className="hidden sm:table-cell py-2.5 px-2 font-mono text-[0.8rem] text-text-muted tabular-nums text-right">
                              {row.termPct}%
                            </td>
                            <td className="hidden sm:table-cell py-2.5 px-2 text-[0.82rem] text-text-muted">
                              {row.remark}
                            </td>
                            <td className="py-2.5 pl-2 pr-3 sm:pr-4 whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1" role="group" aria-label={`Attendance for ${row.student}`}>
                                <button
                                  type="button"
                                  aria-pressed={row.status === "present"}
                                  aria-label={`Mark ${row.student} present`}
                                  onClick={() => setAttendanceStatus(row.rollNo, "present")}
                                  className={statusButtonClass(row.status === "present", "present")}
                                >
                                  P
                                </button>
                                <button
                                  type="button"
                                  aria-pressed={row.status === "late"}
                                  aria-label={`Mark ${row.student} late`}
                                  onClick={() => setAttendanceStatus(row.rollNo, "late")}
                                  className={statusButtonClass(row.status === "late", "late")}
                                >
                                  L
                                </button>
                                <button
                                  type="button"
                                  aria-pressed={row.status === "absent"}
                                  aria-label={`Mark ${row.student} absent`}
                                  onClick={() => setAttendanceStatus(row.rollNo, "absent")}
                                  className={statusButtonClass(row.status === "absent", "absent")}
                                >
                                  A
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {role === "administrator" && (
                <section className="space-y-6">
                  <div className="border-t border-b border-border py-5">
                    <h2 className="text-[0.95rem] font-semibold text-text m-0 mb-4">
                      Cohort attendance standing
                    </h2>
                    <HorizontalBarChart data={state.groups} />
                  </div>
                  <div className="border-b border-border pb-5">
                    <h2 className="text-[0.95rem] font-semibold text-text m-0 mb-3">
                      Recent leave actions
                    </h2>
                    <div className="divide-y divide-border-subtle border-t border-border-subtle">
                      {state.leaves.map((l) => (
                        <div key={l.id} className="py-2.5 flex items-center justify-between gap-3 text-[0.875rem]">
                          <span>
                            <strong className="font-medium text-text">{l.student}</strong>{" "}
                            <span className="text-text-muted">· {l.cohort} · {l.dates}</span>
                          </span>
                          <span className="font-mono text-[0.76rem] uppercase text-text-muted">{l.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {role === "principal" && (
                <div className="space-y-6">
                  <div className="border border-border bg-surface p-5">
                    <h2 className="text-[0.95rem] font-semibold text-text m-0 mb-3">
                      Weekly attendance trajectory
                    </h2>
                    <SparklineTrend
                      ariaLabel="Weekly attendance trend"
                      points={[
                        { date: "Mon", value: 84 },
                        { date: "Tue", value: 88 },
                        { date: "Wed", value: 86 },
                        { date: "Thu", value: 91 },
                        { date: "Today", value: liveAttPct }
                      ]}
                    />
                  </div>
                  <div className="border-t border-b border-border py-5">
                    <h2 className="text-[0.95rem] font-semibold text-text m-0 mb-3">
                      Department / grade comparison
                    </h2>
                    <HorizontalBarChart data={state.groups} tone="bronze" />
                  </div>
                </div>
              )}

              {role === "hod" && (
                <section className="border border-border bg-surface">
                  <div className="px-4 py-3 bg-surface-alt/60 border-b border-border-subtle">
                    <h2 className="text-[0.95rem] font-semibold text-text m-0">
                      Leave review queue
                    </h2>
                  </div>
                  <div className="divide-y divide-border-subtle">
                    {state.leaves.map((l) => (
                      <div key={l.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-medium text-text m-0">{l.student}</p>
                          <p className="text-[0.82rem] text-text-muted m-0">
                            {l.cohort} · {l.dates} · {l.reason}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[0.75rem] uppercase text-text-muted mr-1">
                            {l.status}
                          </span>
                          {l.status === "pending" && (
                            <>
                              <Button size="sm" onClick={() => decideLeave(l.id, "approved")}>Approve</Button>
                              <Button size="sm" variant="outline" onClick={() => decideLeave(l.id, "rejected")}>Reject</Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {role === "student" && (
                <section className="space-y-5 border border-border bg-surface p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-border-subtle">
                    <h2 className="font-display text-[1.35rem] font-medium m-0">
                      {state.attendance[0].student} — Personal Ledger
                    </h2>
                    <span className="font-mono text-[0.78rem] text-text-subtle">
                      {state.attendance[0].rollNo}
                    </span>
                  </div>
                  <p className="text-[0.9rem] text-text-muted m-0">
                    Today&apos;s status: <strong className="text-text capitalize">{state.attendance[0].status}</strong>.
                    Only coordinator-approved published marks appear here.
                  </p>
                  <HorizontalBarChart
                    data={[
                      { label: "Mathematics", value: 92 },
                      { label: mode === "college" ? "Data Structures" : "Physics", value: 86 },
                      { label: "Literature & Ethics", value: 95 }
                    ]}
                  />
                </section>
              )}

              {role === "parent" && (
                <section className="border-t-2 border-accent bg-surface p-5 sm:p-6 shadow-[var(--shadow-sm)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border-subtle">
                    <h2 className="font-display text-[1.35rem] font-medium m-0">
                      Linked guardian view
                    </h2>
                    <select
                      aria-label="Select linked student"
                      value={childIdx}
                      onChange={(e) => setChildIdx(Number(e.target.value))}
                      className="min-h-[36px] rounded-[var(--radius-sm)] border border-border bg-bg px-3 text-[0.875rem] text-text"
                    >
                      <option value={0}>{state.attendance[0].student} ({state.attendance[0].rollNo})</option>
                      <option value={1}>{state.attendance[1].student} ({state.attendance[1].rollNo})</option>
                    </select>
                  </div>
                  <dl className="divide-y divide-border-subtle m-0">
                    <div className="py-2.5 grid sm:grid-cols-[130px_1fr] gap-2">
                      <dt className="font-mono text-[0.74rem] uppercase text-text-subtle">Student</dt>
                      <dd className="text-[0.9rem] font-medium text-text m-0">{state.attendance[childIdx].student}</dd>
                    </div>
                    <div className="py-2.5 grid sm:grid-cols-[130px_1fr] gap-2">
                      <dt className="font-mono text-[0.74rem] uppercase text-text-subtle">Today</dt>
                      <dd className="text-[0.9rem] capitalize text-text m-0">{state.attendance[childIdx].status}</dd>
                    </div>
                    <div className="py-2.5 grid sm:grid-cols-[130px_1fr] gap-2">
                      <dt className="font-mono text-[0.74rem] uppercase text-text-subtle">Term standing</dt>
                      <dd className="font-mono text-[0.88rem] text-text m-0 tabular-nums">{state.attendance[childIdx].termPct}%</dd>
                    </div>
                  </dl>
                  <p className="text-[0.8rem] text-text-subtle m-0 pt-2">
                    In authenticated deployments, adult college students require explicit consent before guardian access activates.
                  </p>
                </section>
              )}
            </div>

            {/* Real Right-Hand Contextual Operational Rail */}
            <aside className="xl:col-span-4 space-y-6" aria-label="Operational context">
              <div className="border-t border-border pt-4">
                <h2 className="font-mono text-[0.72rem] uppercase tracking-[0.07em] text-text-subtle m-0 mb-3">
                  Today&apos;s schedule
                </h2>
                <ol className="divide-y divide-border-subtle list-none m-0 p-0">
                  {state.schedule.map((item) => (
                    <li key={item.time} className="py-2.5 flex items-baseline justify-between gap-3 text-[0.84rem]">
                      <div className="min-w-0">
                        <span className="font-mono text-[0.76rem] text-accent-text tabular-nums mr-2">
                          {item.time}
                        </span>
                        <span className="text-text font-medium">{item.slot}</span>
                      </div>
                      <span className="font-mono text-[0.74rem] text-text-subtle shrink-0">{item.room}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="border-t border-border pt-4">
                <h2 className="font-mono text-[0.72rem] uppercase tracking-[0.07em] text-text-subtle m-0 mb-3">
                  Action queue
                </h2>
                <ul className="space-y-2.5 list-none m-0 p-0 text-[0.84rem] text-text-muted">
                  {state.alerts.map((msg) => (
                    <li key={msg} className="border-l-2 border-secondary pl-3 leading-snug">
                      {msg}
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
