import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Lock, ShieldCheck } from "lucide-react";
import { PLATFORM_ROLES, type PlatformRole } from "../../types/academic";
import { Tabs } from "../../components/ui/Tabs";
import { StatusBadge } from "../../components/ui/Surface";

const ROLE_PREVIEW_ROWS: Record<
  PlatformRole,
  { context: string; rows: Array<{ label: string; value: string; note: string }> }
> = {
  administrator: {
    context: "Institution registry · Single-campus setup",
    rows: [
      { label: "Institution mode", value: "Configurable", note: "School or college schema" },
      { label: "User directory", value: "6 roles planned", note: "Deny-by-default permissions" },
      { label: "Guardian linking", value: "Explicit opt-in", note: "Verified family-to-student map" }
    ]
  },
  principal: {
    context: "Campus snapshot · Leadership overview",
    rows: [
      { label: "Attendance roll-up", value: "Daily digest", note: "Grouped by class or department" },
      { label: "Official circulars", value: "Approval queue", note: "Draft → Review → Published" },
      { label: "Exam readiness", value: "Term tracker", note: "Submission status per subject" }
    ]
  },
  hod: {
    context: "Department coordination · Term III",
    rows: [
      { label: "Subject allocations", value: "Batch & section", note: "Prevents duplicate timetable slots" },
      { label: "Mark verification", value: "Pending sign-off", note: "Coordinator check before release" },
      { label: "Faculty notices", value: "Scoped broadcast", note: "Visible only to department staff" }
    ]
  },
  teacher: {
    context: "Daily instruction · Period register",
    rows: [
      { label: "Today's register", value: "One-screen roll", note: "Keyboard-friendly attendance entry" },
      { label: "Assignments", value: "Deadline linked", note: "Tracks submitted vs. pending" },
      { label: "Student remarks", value: "Structured notes", note: "Shared selectively with families" }
    ]
  },
  student: {
    context: "Personal academic desk · Current term",
    rows: [
      { label: "Weekly timetable", value: "Chronological", note: "Room and faculty attached" },
      { label: "Coursework due", value: "Clear queue", note: "Upcoming deadlines in date order" },
      { label: "Published results", value: "Read-only ledger", note: "Released after HOD approval" }
    ]
  },
  parent: {
    context: "Family view · Linked children only",
    rows: [
      { label: "Child selector", value: "Aarav / Meera", note: "Fictional sample records" },
      { label: "Attendance & marks", value: "Read-only", note: "No access to other families' data" },
      { label: "School notices", value: "Verified channel", note: "Calendar dates and class updates" }
    ]
  }
};

export function WorkspacesSection() {
  const [role, setRole] = useState<PlatformRole>("teacher");
  const prefersReducedMotion = useReducedMotion();
  const definition = PLATFORM_ROLES.find((item) => item.id === role)!;
  const preview = ROLE_PREVIEW_ROWS[role];

  return (
    <section
      id="workspaces"
      aria-labelledby="workspaces-heading"
      className="py-20 sm:py-28 border-t border-border-subtle"
    >
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
        <div className="max-w-[60ch]">
          <h2
            id="workspaces-heading"
            className="font-display text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.08] tracking-[-0.025em]"
          >
            Six workspaces over one source of truth
          </h2>
          <p className="mt-4 text-[1.03rem] text-text-muted leading-[1.68]">
            Every role works on the same academic records—scoped deliberately to the information
            and actions that belong to their job. Switch roles below to inspect the planned
            workspace design.
          </p>
        </div>

        <div className="mt-9">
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

        <div className="mt-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={role}
              role="tabpanel"
              aria-labelledby={`tab-${role}`}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
              className="grid lg:grid-cols-12 gap-8 rounded-[var(--radius-xl)] border border-border bg-surface p-6 sm:p-8 shadow-[var(--shadow-sm)]"
            >
              <div className="lg:col-span-5 flex flex-col justify-between gap-6">
                <div>
                  <StatusBadge tone={role === "parent" ? "secondary" : "accent"}>
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Illustrative role preview
                  </StatusBadge>
                  <h3 className="font-display text-[1.65rem] font-medium mt-4 leading-tight">
                    {definition.label}
                  </h3>
                  <p className="mt-3 text-[0.98rem] text-text-muted leading-relaxed">
                    {definition.scopeSummary}
                  </p>
                  <ul className="mt-5 space-y-2.5 list-none p-0 m-0">
                    {definition.primaryTasks.map((task) => (
                      <li key={task} className="flex items-start gap-2.5 text-[0.9375rem] text-text">
                        <Check className="w-4 h-4 text-accent-text shrink-0 mt-1" aria-hidden="true" />
                        <span>{task}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="text-[0.8125rem] text-text-subtle flex items-center gap-2 pt-4 border-t border-border-subtle">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Every route and record is protected by server-side RBAC, HttpOnly sessions, and institution scoping.
                </p>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center">
                <div className="rounded-[var(--radius-lg)] border border-border bg-bg p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-border-subtle">
                    <span className="text-[0.875rem] font-medium text-text">{preview.context}</span>
                    <span className="font-mono text-[0.75rem] text-text-subtle">Preview</span>
                  </div>
                  <dl className="divide-y divide-border-subtle m-0">
                    {preview.rows.map((row) => (
                      <div
                        key={row.label}
                        className="py-3.5 grid sm:grid-cols-[1fr_auto] sm:items-baseline gap-x-4 gap-y-0.5"
                      >
                        <dt className="text-[0.9rem] font-medium text-text">{row.label}</dt>
                        <dd className="text-[0.875rem] font-medium text-accent-text sm:text-right whitespace-nowrap m-0">
                          {row.value}
                        </dd>
                        <dd className="text-[0.82rem] text-text-muted sm:col-span-2 m-0">
                          {row.note}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
