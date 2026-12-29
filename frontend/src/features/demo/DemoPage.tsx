import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, RotateCcw, ShieldAlert } from "lucide-react";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button, buttonClasses } from "../../components/ui/Button";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { Tabs } from "../../components/ui/Tabs";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { HorizontalBarChart, SparklineTrend } from "../../components/ui/Charts";

type DemoRole = "administrator" | "principal" | "hod" | "teacher" | "student" | "parent";
type InstitutionMode = "school" | "college";

interface DemoAttendanceRow {
  student: string;
  rollNo: string;
  status: "present" | "absent" | "late";
}

interface DemoLeaveRow {
  id: string;
  student: string;
  dates: string;
  status: "pending" | "approved" | "rejected";
}

interface DemoState {
  institutionName: string;
  cohortLabel: string;
  attendance: DemoAttendanceRow[];
  leaves: DemoLeaveRow[];
  groups: Array<{ label: string; value: number }>;
}

function initialDemoState(mode: InstitutionMode): DemoState {
  if (mode === "college") {
    return {
      institutionName: "Northbridge Institute of Technology (Fictional)",
      cohortLabel: "B.Tech CSE · Sem V · Batch A",
      attendance: [
        { student: "Aarav Kulkarni", rollNo: "CSE24-011", status: "present" as const },
        { student: "Meera Nair", rollNo: "CSE24-014", status: "present" as const },
        { student: "Rohan Deshmukh", rollNo: "CSE24-019", status: "absent" as const },
        { student: "Zoya Siddiqui", rollNo: "CSE24-024", status: "late" as const }
      ],
      leaves: [
        { id: "l1", student: "Rohan Deshmukh", dates: "2026-12-29 → 2026-12-30", status: "pending" as const },
        { id: "l2", student: "Ananya Iyer", dates: "2026-12-22 → 2026-12-22", status: "approved" as const }
      ],
      groups: [
        { label: "CSE Sem V · A", value: 91.4 },
        { label: "ECE Sem III · B", value: 84.2 },
        { label: "ME Sem VII · A", value: 72.8 }
      ]
    };
  }
  return {
    institutionName: "Willowbrook Public School (Fictional)",
    cohortLabel: "Grade 10 · Section B",
    attendance: [
      { student: "Kabir Menon", rollNo: "10B-01", status: "present" as const },
      { student: "Diya Sharma", rollNo: "10B-04", status: "present" as const },
      { student: "Ishaan Verma", rollNo: "10B-07", status: "absent" as const },
      { student: "Sana Patel", rollNo: "10B-12", status: "present" as const }
    ],
    leaves: [
      { id: "s1", student: "Ishaan Verma", dates: "2026-12-29 → 2026-12-31", status: "pending" as const },
      { id: "s2", student: "Neha Rao", dates: "2026-12-19 → 2026-12-19", status: "approved" as const }
    ],
    groups: [
      { label: "Grade 10 · A", value: 94.0 },
      { label: "Grade 10 · B", value: 88.5 },
      { label: "Grade 9 · C", value: 81.2 }
    ]
  };
}

/**
 * Completely isolated browser-local public demonstration of all 6 Scholia roles.
 * ZERO network calls, ZERO auth sessions, ZERO production database contact.
 */
export function DemoPage() {
  const [mode, setMode] = useState<InstitutionMode>("school");
  const [role, setRole] = useState<DemoRole>("administrator");
  const [childIdx, setChildIdx] = useState(0);
  const [state, setState] = useState(() => initialDemoState("school"));

  const switchMode = (next: InstitutionMode) => {
    setMode(next);
    setChildIdx(0);
    setState(initialDemoState(next));
  };

  const resetDemo = () => {
    setChildIdx(0);
    setState(initialDemoState(mode));
  };

  const toggleAttendance = (idx: number) => {
    setState((prev) => {
      const nextRows: DemoAttendanceRow[] = [...prev.attendance];
      const order: DemoAttendanceRow["status"][] = ["present", "absent", "late"];
      const current = order.indexOf(nextRows[idx].status);
      nextRows[idx] = { ...nextRows[idx], status: order[(current + 1) % order.length] };
      return { ...prev, attendance: nextRows };
    });
  };

  const decideLeave = (id: string, status: DemoLeaveRow["status"]) => {
    setState((prev) => ({
      ...prev,
      leaves: prev.leaves.map((l) => (l.id === id ? { ...l, status } : l))
    }));
  };

  const presentCount = state.attendance.filter((r) => r.status !== "absent").length;
  const liveAttPct = Math.round((presentCount / state.attendance.length) * 100);

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <div
        role="region"
        aria-label="Interactive demo notice"
        className="bg-secondary/20 border-b border-secondary/40 px-4 py-2 text-[0.82rem] text-text"
      >
        <div className="mx-auto max-w-[var(--container-max)] flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-medium">
            <ShieldAlert className="w-4 h-4 text-accent-text shrink-0" aria-hidden="true" />
            Interactive Demo — Fictional Data Only. Browser-local state; zero API calls or real accounts.
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={resetDemo}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset demo
            </Button>
          </div>
        </div>
      </div>

      <header className="border-b border-border bg-surface px-4 sm:px-8 h-[var(--nav-height)] flex items-center justify-between gap-3">
        <Link to="/" className="no-underline shrink-0">
          <BrandMark subtitle="Public Demo" />
        </Link>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <Link to="/" className={buttonClasses("ghost", "sm", "hidden sm:inline-flex whitespace-nowrap")}>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Home
          </Link>
          <Link to="/login" className={buttonClasses("primary", "sm", "whitespace-nowrap")}>
            Sign in
          </Link>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[var(--container-max)] px-4 sm:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[0.8rem] uppercase tracking-[0.07em] text-text-muted m-0">
              {state.institutionName} · {state.cohortLabel}
            </p>
            <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] m-0">
              Explore all six Scholia workspaces
            </h1>
          </div>
          <Tabs<InstitutionMode>
            ariaLabel="Demo institution mode"
            value={mode}
            onChange={switchMode}
            options={[
              { id: "school", label: "School" },
              { id: "college", label: "College" }
            ]}
          />
        </div>

        <Tabs<DemoRole>
          ariaLabel="Choose demo role"
          value={role}
          onChange={setRole}
          options={[
            { id: "administrator", label: "Admin" },
            { id: "principal", label: "Principal" },
            { id: "hod", label: "HOD" },
            { id: "teacher", label: "Teacher" },
            { id: "student", label: "Student" },
            { id: "parent", label: "Parent" }
          ]}
        />

        {role === "administrator" && (
          <div className="grid lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-7">
              <CardHeader><h2 className="font-display text-[1.2rem] font-medium">Operations command center (Demo)</h2></CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-[var(--radius-md)] border border-border-subtle p-3">
                    <p className="text-[0.76rem] text-text-muted m-0">Live register</p>
                    <p className="font-display text-[1.6rem] tabular-nums m-0">{liveAttPct}%</p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-border-subtle p-3">
                    <p className="text-[0.76rem] text-text-muted m-0">Pending leaves</p>
                    <p className="font-display text-[1.6rem] tabular-nums m-0">{state.leaves.filter((l) => l.status === "pending").length}</p>
                  </div>
                  <div className="rounded-[var(--radius-md)] border border-border-subtle p-3">
                    <p className="text-[0.76rem] text-text-muted m-0">Model</p>
                    <p className="font-display text-[1.35rem] m-0 capitalize">{mode}</p>
                  </div>
                </div>
                <HorizontalBarChart data={state.groups} />
              </CardContent>
            </Card>
            <Card className="lg:col-span-5">
              <CardHeader><h2 className="font-display text-[1.2rem] font-medium">Isolation guarantee</h2></CardHeader>
              <CardContent className="text-[0.9rem] text-text-muted space-y-2 leading-relaxed">
                <p className="m-0">Switching roles here updates local React memory only. It never issues session cookies or calls backend endpoints.</p>
                <p className="m-0">Try toggling attendance in the <strong>Teacher</strong> tab or approving a leave in <strong>HOD</strong>—the live demo counters update immediately.</p>
              </CardContent>
            </Card>
          </div>
        )}

        {role === "principal" && (
          <div className="grid lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader><h2 className="font-display text-[1.2rem] font-medium">Attendance trend (Fictional)</h2></CardHeader>
              <CardContent>
                <SparklineTrend
                  ariaLabel="Demo attendance trend"
                  points={[
                    { date: "Mon", value: 84 },
                    { date: "Tue", value: 88 },
                    { date: "Wed", value: 86 },
                    { date: "Thu", value: 91 },
                    { date: "Today", value: liveAttPct }
                  ]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><h2 className="font-display text-[1.2rem] font-medium">Cohort comparisons</h2></CardHeader>
              <CardContent><HorizontalBarChart data={state.groups} tone="bronze" /></CardContent>
            </Card>
          </div>
        )}

        {role === "hod" && (
          <Card>
            <CardHeader><h2 className="font-display text-[1.2rem] font-medium">Department leave review queue (Interactive)</h2></CardHeader>
            <CardContent className="space-y-3">
              {state.leaves.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-subtle p-3">
                  <div>
                    <p className="font-medium m-0">{l.student}</p>
                    <p className="text-[0.8rem] text-text-muted m-0">{l.dates}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={l.status === "approved" ? "success" : l.status === "rejected" ? "danger" : "warning"}>{l.status}</StatusBadge>
                    {l.status === "pending" && (
                      <>
                        <Button size="sm" onClick={() => decideLeave(l.id, "approved")}>Approve</Button>
                        <Button size="sm" variant="outline" onClick={() => decideLeave(l.id, "rejected")}>Reject</Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {role === "teacher" && (
          <Card>
            <CardHeader>
              <h2 className="font-display text-[1.2rem] font-medium">Interactive attendance register ({liveAttPct}% present)</h2>
              <span className="text-[0.82rem] text-text-muted">Click any status pill to cycle</span>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {state.attendance.map((row, idx) => (
                <div key={row.rollNo} className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-subtle p-3">
                  <div>
                    <p className="font-medium m-0">{row.student}</p>
                    <p className="font-mono text-[0.78rem] text-text-muted m-0">{row.rollNo}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleAttendance(idx)}
                    className="cursor-pointer bg-transparent border-0 p-0"
                    aria-label={`Toggle attendance for ${row.student}, currently ${row.status}`}
                  >
                    <StatusBadge tone={row.status === "present" ? "success" : row.status === "late" ? "warning" : "danger"}>
                      {row.status}
                    </StatusBadge>
                  </button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {role === "student" && (
          <Card>
            <CardHeader><h2 className="font-display text-[1.2rem] font-medium">{state.attendance[0].student} — Personal Ledger</h2></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-[0.9rem] text-text-muted m-0">
                Today&apos;s attendance status: <strong>{state.attendance[0].status}</strong>. Only published assessment results appear in student views.
              </p>
              <HorizontalBarChart
                data={[
                  { label: "Mathematics", value: 92 },
                  { label: "Physics / Systems", value: 86 },
                  { label: "Literature / Ethics", value: 95 }
                ]}
              />
            </CardContent>
          </Card>
        )}

        {role === "parent" && (
          <Card>
            <CardHeader>
              <h2 className="font-display text-[1.2rem] font-medium">Family portal — Linked child switch</h2>
              <select
                aria-label="Select fictional linked child"
                value={childIdx}
                onChange={(e) => setChildIdx(Number(e.target.value))}
                className="min-h-[38px] rounded-[var(--radius-md)] border border-border bg-bg px-3 text-[0.9rem] text-text"
              >
                <option value={0}>{state.attendance[0].student} ({state.attendance[0].rollNo})</option>
                <option value={1}>{state.attendance[1].student} ({state.attendance[1].rollNo})</option>
              </select>
            </CardHeader>
            <CardContent className="space-y-2 text-[0.9rem] text-text-muted">
              <p className="m-0">
                Showing fictional record for <strong className="text-text">{state.attendance[childIdx].student}</strong>.
                Current status: <strong>{state.attendance[childIdx].status}</strong>.
              </p>
              <p className="m-0">In the authenticated app, adult college students require explicit consent before guardian access is granted.</p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
