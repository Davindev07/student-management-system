import { useState } from "react";
import { PLATFORM_ROLES, type PlatformRole } from "../../types/academic";
import { Tabs } from "../../components/ui/Tabs";

const ROLE_PREVIEW_ROWS: Record<
  PlatformRole,
  { index: string; context: string; rows: Array<{ label: string; value: string; note: string }> }
> = {
  administrator: {
    index: "01",
    context: "Institution registry · Single-campus setup",
    rows: [
      { label: "Institution mode", value: "Configurable", note: "School or college schema" },
      { label: "User directory", value: "6 active roles", note: "Deny-by-default permissions" },
      { label: "Guardian linking", value: "Explicit opt-in", note: "Verified family-to-student map" }
    ]
  },
  principal: {
    index: "02",
    context: "Campus snapshot · Leadership overview",
    rows: [
      { label: "Attendance roll-up", value: "Daily digest", note: "Grouped by class or department" },
      { label: "Official circulars", value: "Approval queue", note: "Draft → Review → Published" },
      { label: "Exam readiness", value: "Term tracker", note: "Submission status per subject" }
    ]
  },
  hod: {
    index: "03",
    context: "Department coordination · Term III",
    rows: [
      { label: "Subject allocations", value: "Batch & section", note: "Prevents duplicate timetable slots" },
      { label: "Mark verification", value: "Pending sign-off", note: "Coordinator check before release" },
      { label: "Faculty notices", value: "Scoped broadcast", note: "Visible only to department staff" }
    ]
  },
  teacher: {
    index: "04",
    context: "Daily instruction · Period register",
    rows: [
      { label: "Today's register", value: "One-screen roll", note: "Keyboard-friendly attendance entry" },
      { label: "Assignments", value: "Deadline linked", note: "Tracks submitted vs. pending" },
      { label: "Student remarks", value: "Structured notes", note: "Shared selectively with families" }
    ]
  },
  student: {
    index: "05",
    context: "Personal academic desk · Current term",
    rows: [
      { label: "Weekly timetable", value: "Chronological", note: "Room and faculty attached" },
      { label: "Coursework due", value: "Clear queue", note: "Upcoming deadlines in date order" },
      { label: "Published results", value: "Read-only ledger", note: "Released after HOD approval" }
    ]
  },
  parent: {
    index: "06",
    context: "Family view · Linked children only",
    rows: [
      { label: "Child selector", value: "Aarav / Meera", note: "Fictional preview records" },
      { label: "Attendance & marks", value: "Read-only", note: "No access to other families' data" },
      { label: "School notices", value: "Verified channel", note: "Calendar dates and class updates" }
    ]
  }
};

export function WorkspacesSection() {
  const [role, setRole] = useState<PlatformRole>("teacher");
  const definition = PLATFORM_ROLES.find((item) => item.id === role)!;
  const preview = ROLE_PREVIEW_ROWS[role];

  return (
    <section
      id="workspaces"
      aria-labelledby="workspaces-heading"
      className="py-16 sm:py-22 border-b border-border-subtle"
    >
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
        <div className="max-w-[58ch]">
          <h2
            id="workspaces-heading"
            className="font-display text-[clamp(1.85rem,3.6vw,2.75rem)] font-medium leading-[1.08] tracking-[-0.025em] m-0"
          >
            Six workspaces over one source of truth
          </h2>
          <p className="mt-3.5 text-[0.98rem] text-text-muted leading-[1.65] m-0">
            Every role reads and writes against the same academic records—scoped on the server to
            the actions that belong to their job.
          </p>
        </div>

        <div className="mt-8">
          <Tabs<PlatformRole>
            ariaLabel="Academic platform roles"
            value={role}
            onChange={setRole}
            variant="underline"
            options={PLATFORM_ROLES.map((item) => ({
              id: item.id,
              label: item.label,
              shortLabel: item.shortLabel
            }))}
          />
        </div>

        {/* Open two-column editorial split — zero nested boxes */}
        <div
          key={role}
          role="tabpanel"
          aria-labelledby={`tab-${role}`}
          className="panel-swap mt-8 grid lg:grid-cols-12 gap-8 lg:gap-0 border-t border-b border-border"
        >
          <div className="lg:col-span-5 py-7 lg:pr-10 flex flex-col justify-between gap-6">
            <div>
              <p className="font-mono text-[0.76rem] uppercase tracking-[0.06em] text-accent-text m-0">
                {preview.index} · {definition.shortLabel} Desk
              </p>
              <h3 className="font-display text-[1.75rem] font-medium mt-2 leading-tight m-0">
                {definition.label}
              </h3>
              <p className="mt-3 text-[0.95rem] text-text-muted leading-relaxed m-0">
                {definition.scopeSummary}
              </p>
              <ul className="mt-5 space-y-2 list-disc pl-4 text-[0.9rem] text-text m-0">
                {definition.primaryTasks.map((task) => (
                  <li key={task} className="leading-snug">{task}</li>
                ))}
              </ul>
            </div>

            <p className="text-[0.8rem] text-text-subtle m-0">
              Enforced server-side via RBAC, HttpOnly sessions, and institution scoping.
            </p>
          </div>

          <div className="lg:col-span-7 py-7 lg:pl-10 lg:border-l border-border-subtle flex flex-col justify-center">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-border-subtle">
              <span className="text-[0.875rem] font-medium text-text">{preview.context}</span>
              <span className="font-mono text-[0.72rem] uppercase tracking-[0.06em] text-text-subtle">
                Live preview
              </span>
            </div>
            <dl className="divide-y divide-border-subtle m-0">
              {preview.rows.map((row) => (
                <div
                  key={row.label}
                  className="py-4 grid sm:grid-cols-[1fr_auto] sm:items-baseline gap-x-4 gap-y-0.5"
                >
                  <dt className="text-[0.94rem] font-medium text-text">{row.label}</dt>
                  <dd className="font-mono text-[0.82rem] font-medium text-accent-text sm:text-right whitespace-nowrap m-0">
                    {row.value}
                  </dd>
                  <dd className="text-[0.84rem] text-text-muted sm:col-span-2 m-0">
                    {row.note}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
