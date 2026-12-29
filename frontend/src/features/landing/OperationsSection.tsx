import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  BellRing,
  BookMarked,
  CalendarCheck2,
  ClipboardCheck,
  FileSpreadsheet,
  Send
} from "lucide-react";
import { cn } from "../../lib/utils";

const OPERATIONS_STEPS = [
  {
    id: "attendance",
    title: "Attendance register",
    actor: "Teacher / Faculty",
    summary: "Daily section or lecture batch roll recorded once, timestamped, and linked to the academic year.",
    detail: "Reduces duplicate paper registers and flags consecutive absences for coordinator follow-up.",
    icon: CalendarCheck2
  },
  {
    id: "assignments",
    title: "Coursework & submissions",
    actor: "Teacher → Student",
    summary: "Assignments attach directly to a subject and cohort, keeping due dates visible to students and parents.",
    detail: "Supports text and validated link submissions with review statuses and clear deadline visibility.",
    icon: BookMarked
  },
  {
    id: "verification",
    title: "Coordinator review",
    actor: "HOD / Supervisor",
    summary: "Internal assessments, syllabus progress, and irregular attendance patterns route through one review queue.",
    detail: "Keeps errors and incomplete grades from being published prematurely to families.",
    icon: ClipboardCheck
  },
  {
    id: "exams",
    title: "Examination ledger",
    actor: "Academic office",
    summary: "Marks sit beside credit or subject structure so term transcripts reconcile cleanly without spreadsheets.",
    detail: "Planned with explicit draft, approved, and published states.",
    icon: FileSpreadsheet
  },
  {
    id: "notices",
    title: "Institutional notices",
    actor: "Principal / Director",
    summary: "Circulars target the right audience—whole campus, a single department, or one section.",
    detail: "Replaces fragmented messaging groups with a durable, searchable notice board.",
    icon: Send
  },
  {
    id: "family-update",
    title: "Guardian digest",
    actor: "Parent / Guardian",
    summary: "Families receive calm, verified summaries scoped strictly to their linked children.",
    detail: "Designed as a core Version 1 pillar, not an afterthought or external add-on.",
    icon: BellRing
  }
];

export function OperationsSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const prefersReducedMotion = useReducedMotion();
  const active = OPERATIONS_STEPS[activeIndex];
  const ActiveIcon = active.icon;

  return (
    <section
      id="operations"
      aria-labelledby="operations-heading"
      className="py-20 sm:py-28 bg-[var(--surface-inverted)] text-[var(--text-inverted)]"
    >
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-[58ch]">
            <h2
              id="operations-heading"
              className="font-display text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.08] tracking-[-0.025em] text-[var(--text-inverted)]"
            >
              How daily academic work moves without getting lost
            </h2>
            <p className="mt-4 text-[1.03rem] text-[var(--text-inverted-muted)] leading-[1.68]">
              Select any stage below to trace how records travel from classroom entry to verified
              family visibility. These workflow modules are planned across Phases 2 through 4.
            </p>
          </div>
          <span className="text-[0.8125rem] text-[var(--text-inverted-muted)] border border-white/20 rounded-[var(--radius-pill)] px-3 py-1 self-start lg:self-auto whitespace-nowrap">
            Planned architecture · Phases 2–4
          </span>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Ordered operational sequence */}
          <ol className="lg:col-span-6 grid sm:grid-cols-2 lg:grid-cols-1 gap-2.5 list-none m-0 p-0">
            {OPERATIONS_STEPS.map((step, index) => {
              const Icon = step.icon;
              const isActive = index === activeIndex;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    aria-pressed={isActive}
                    className={cn(
                      "w-full text-left flex items-center gap-3.5 px-4 py-3.5 rounded-[var(--radius-lg)] border cursor-pointer transition-[background-color,border-color,color] duration-[var(--duration-fast)] ease-[var(--ease-out)]",
                      isActive
                        ? "bg-white/12 border-[var(--palette-sand)]/55 text-[var(--text-inverted)]"
                        : "bg-white/[0.03] border-white/10 text-[var(--text-inverted-muted)] hover:bg-white/[0.07] hover:text-[var(--text-inverted)]"
                    )}
                  >
                    <span
                      className={cn(
                        "w-9 h-9 shrink-0 rounded-[var(--radius-md)] inline-flex items-center justify-center",
                        isActive ? "bg-[var(--palette-sand)] text-[var(--palette-charcoal)]" : "bg-white/8 text-[var(--text-inverted-muted)]"
                      )}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-[0.95rem] leading-tight">
                        {step.title}
                      </span>
                      <span className="block text-[0.8rem] opacity-80 mt-0.5 truncate">
                        {step.actor}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Focused operational brief */}
          <div className="lg:col-span-6 lg:sticky lg:top-[calc(var(--nav-height)+2.5rem)]">
            <motion.div
              key={active.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
              className="rounded-[var(--radius-xl)] border border-white/15 bg-white/[0.06] p-6 sm:p-8"
            >
              <div className="w-11 h-11 rounded-[var(--radius-md)] bg-[var(--palette-sand)] text-[var(--palette-charcoal)] inline-flex items-center justify-center mb-5">
                <ActiveIcon className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="font-mono text-[0.78rem] text-[var(--palette-sand)]">
                {active.actor}
              </p>
              <h3 className="font-display text-[1.7rem] font-medium text-[var(--text-inverted)] mt-2 leading-tight">
                {active.title}
              </h3>
              <p className="mt-4 text-[1rem] text-[var(--text-inverted)]/90 leading-[1.68]">
                {active.summary}
              </p>
              <p className="mt-3 text-[0.9375rem] text-[var(--text-inverted-muted)] leading-relaxed">
                {active.detail}
              </p>

              {/* Progress line indicating position in the 6-step sequence */}
              <div className="mt-8 pt-5 border-t border-white/12 flex items-center gap-3">
                <div className="flex-1 h-1.5 rounded-full bg-white/12 overflow-hidden" aria-hidden="true">
                  <div
                    className="h-full bg-[var(--palette-sand)] transition-[width] duration-[var(--duration-base)] ease-[var(--ease-out)]"
                    style={{ width: `${((activeIndex + 1) / OPERATIONS_STEPS.length) * 100}%` }}
                  />
                </div>
                <span className="font-mono text-[0.78rem] text-[var(--text-inverted-muted)] tabular-nums">
                  Stage {activeIndex + 1} of {OPERATIONS_STEPS.length}
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
