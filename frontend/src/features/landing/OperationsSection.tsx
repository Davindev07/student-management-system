import { useState } from "react";
import { usePreferences } from "../../context/PreferencesContext";
import { cn } from "../../lib/utils";

const OPERATIONS_STEPS = [
  {
    id: "attendance",
    num: "01",
    title: "Attendance register",
    actor: "Teacher / Faculty",
    summary: "Daily section or lecture batch roll recorded once, timestamped, and linked to the academic year.",
    detail: "Reduces duplicate paper registers and flags consecutive absences for coordinator follow-up."
  },
  {
    id: "assignments",
    num: "02",
    title: "Coursework & submissions",
    actor: "Teacher → Student",
    summary: "Assignments attach directly to a subject and cohort, keeping due dates visible to students and parents.",
    detail: "Supports text and validated link submissions with review statuses and clear deadline visibility."
  },
  {
    id: "verification",
    num: "03",
    title: "Coordinator review",
    actor: "HOD / Supervisor",
    summary: "Internal assessments, syllabus progress, and irregular attendance patterns route through one review queue.",
    detail: "Keeps errors and incomplete grades from being published prematurely to families."
  },
  {
    id: "exams",
    num: "04",
    title: "Examination ledger",
    actor: "Academic office",
    summary: "Marks sit beside credit or subject structure so term transcripts reconcile cleanly without spreadsheets.",
    detail: "Supports explicit draft, approved, and published states."
  },
  {
    id: "notices",
    num: "05",
    title: "Institutional notices",
    actor: "Principal / Director",
    summary: "Circulars target the right audience—whole campus, a single department, or one section.",
    detail: "Replaces fragmented messaging groups with a durable, searchable notice board."
  },
  {
    id: "family-update",
    num: "06",
    title: "Guardian digest",
    actor: "Parent / Guardian",
    summary: "Families receive calm, verified summaries scoped strictly to their linked children.",
    detail: "Built directly into the core platform, not bolted on as an external add-on."
  }
];

export function OperationsSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const { playCue } = usePreferences();
  const active = OPERATIONS_STEPS[activeIndex];
  const progressScale = (activeIndex + 1) / OPERATIONS_STEPS.length;

  return (
    <section
      id="operations"
      aria-labelledby="operations-heading"
      className="py-16 sm:py-22 bg-[var(--surface-inverted)] text-[var(--text-inverted)]"
    >
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
        <div className="max-w-[58ch] mb-10">
          <h2
            id="operations-heading"
            className="font-display text-[clamp(1.9rem,3.8vw,2.9rem)] font-medium leading-[1.06] tracking-[-0.025em] text-[var(--text-inverted)] m-0"
          >
            From classroom to <span className="italic font-normal text-[var(--palette-sand)]">clarity.</span>
          </h2>
          <p className="mt-3.5 text-[1rem] text-[var(--text-inverted-muted)] leading-[1.62] m-0">
            Explore how attendance, assessments, and academic updates flow securely across your institution.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start border-t border-white/15 pt-2">
          {/* Numbered editorial ledger rows — zero bordered icon boxes */}
          <ol className="lg:col-span-6 divide-y divide-white/12 list-none m-0 p-0">
            {OPERATIONS_STEPS.map((step, index) => {
              const isActive = index === activeIndex;
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (index !== activeIndex) playCue("toggle");
                      setActiveIndex(index);
                    }}
                    aria-pressed={isActive}
                    className={cn(
                      "w-full text-left flex items-baseline gap-4 py-4 pl-4 pr-2 border-l-2 cursor-pointer bg-transparent transition-[border-color,color,background-color] duration-[var(--duration-fast)]",
                      isActive
                        ? "border-[var(--palette-sand)] text-[var(--text-inverted)] bg-white/[0.05]"
                        : "border-transparent text-[var(--text-inverted-muted)] hover:text-[var(--text-inverted)] hover:bg-white/[0.03]"
                    )}
                  >
                    <span className="font-mono text-[0.78rem] tabular-nums text-[var(--palette-sand)] shrink-0">
                      {step.num}
                    </span>
                    <span className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-4 gap-y-0.5">
                      <span className="font-medium text-[0.98rem]">{step.title}</span>
                      <span className="text-[0.78rem] opacity-75 shrink-0">{step.actor}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Unboxed sticky editorial brief on true Forest Green canvas */}
          <div className="lg:col-span-6 lg:sticky lg:top-[calc(var(--nav-height)+2rem)] py-4 lg:py-6">
            <div key={active.id} className="panel-swap">
              <p className="font-mono text-[0.76rem] uppercase tracking-[0.07em] text-[var(--palette-sand)] m-0">
                Stage {active.num} · {active.actor}
              </p>
              <h3 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium text-[var(--text-inverted)] mt-2.5 leading-[1.1] m-0">
                {active.title}
              </h3>
              <p className="mt-4 text-[1.02rem] text-[var(--text-inverted)]/92 leading-[1.68] max-w-[48ch] m-0">
                {active.summary}
              </p>
              <p className="mt-3 text-[0.94rem] text-[var(--text-inverted-muted)] leading-relaxed max-w-[48ch] m-0">
                {active.detail}
              </p>
            </div>

            {/* Compositor-only scaleX() progress bar (zero layout animation) */}
            <div className="mt-8 pt-5 border-t border-white/15 flex items-center gap-4">
              <div className="flex-1 h-[2px] bg-white/15 overflow-hidden" aria-hidden="true">
                <div
                  className="h-full w-full bg-[var(--palette-sand)] bar-scale"
                  style={{ transform: `scaleX(${progressScale})` }}
                />
              </div>
              <span className="font-mono text-[0.75rem] text-[var(--text-inverted-muted)] tabular-nums">
                {activeIndex + 1} / {OPERATIONS_STEPS.length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
