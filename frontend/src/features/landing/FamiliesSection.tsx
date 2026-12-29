import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Calendar, CheckCircle2, MessageSquareText, Users } from "lucide-react";
import { StatusBadge } from "../../components/ui/Surface";
import { cn } from "../../lib/utils";

interface ChildPreview {
  id: string;
  name: string;
  cohort: string;
  rollNo: string;
  attendanceNote: string;
  upcomingItem: string;
  latestNotice: string;
}

const SAMPLE_CHILDREN: ChildPreview[] = [
  {
    id: "aarav",
    name: "Aarav Menon",
    cohort: "Grade 10 · Section A",
    rollNo: "SCH-10A-04",
    attendanceNote: "Present for recent recorded sessions",
    upcomingItem: "Mathematics worksheet due Friday",
    latestNotice: "Term briefing meeting scheduled next week"
  },
  {
    id: "meera",
    name: "Meera Menon",
    cohort: "Grade 7 · Section B",
    rollNo: "SCH-07B-11",
    attendanceNote: "One approved medical leave logged this month",
    upcomingItem: "Science lab notebook check on Thursday",
    latestNotice: "Annual reading week book list published"
  }
];

export function FamiliesSection() {
  const [selectedId, setSelectedId] = useState(SAMPLE_CHILDREN[0].id);
  const prefersReducedMotion = useReducedMotion();
  const child = SAMPLE_CHILDREN.find((item) => item.id === selectedId) ?? SAMPLE_CHILDREN[0];

  return (
    <section
      id="families"
      aria-labelledby="families-heading"
      className="py-20 sm:py-28 bg-surface-sand/35 border-b border-border-subtle"
    >
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-12 items-center">
        {/* Sample family card */}
        <div className="lg:col-span-6 order-2 lg:order-1">
          <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 sm:p-7 shadow-[var(--shadow-md)]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border-subtle">
              <div className="flex items-center gap-2 text-text font-medium">
                <Users className="w-4 h-4 text-secondary-text" aria-hidden="true" />
                <span>Linked children preview</span>
              </div>
              <StatusBadge tone="secondary">Sample family view</StatusBadge>
            </div>

            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Select sample child">
              {SAMPLE_CHILDREN.map((item) => {
                const selected = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      "min-h-[40px] px-4 rounded-[var(--radius-md)] border text-[0.875rem] font-medium cursor-pointer transition-[background-color,border-color,color] duration-[var(--duration-fast)]",
                      selected
                        ? "bg-accent text-accent-foreground border-transparent"
                        : "bg-bg text-text border-border-strong hover:bg-surface-alt"
                    )}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={child.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className="mt-5 rounded-[var(--radius-lg)] border border-border-subtle bg-bg p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-[1.35rem] font-medium text-text">
                    {child.name}
                  </h3>
                  <span className="font-mono text-[0.78rem] text-text-muted tabular-nums">
                    {child.rollNo}
                  </span>
                </div>
                <p className="text-[0.875rem] text-text-muted mt-0.5">{child.cohort}</p>

                <ul className="mt-5 space-y-3 list-none p-0 m-0">
                  <li className="flex items-start gap-2.5 text-[0.9rem] text-text">
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{child.attendanceNote}</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-[0.9rem] text-text">
                    <Calendar className="w-4 h-4 text-accent-text shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{child.upcomingItem}</span>
                  </li>
                  <li className="flex items-start gap-2.5 text-[0.9rem] text-text">
                    <MessageSquareText className="w-4 h-4 text-secondary-text shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{child.latestNotice}</span>
                  </li>
                </ul>
              </motion.div>
            </AnimatePresence>

            <p className="mt-4 text-[0.8rem] text-text-subtle">
              Fictional names used for layout demonstration. Live guardian access controls arrive in
              Phases 2 and 4.
            </p>
          </div>
        </div>

        {/* Editorial copy */}
        <div className="lg:col-span-6 order-1 lg:order-2">
          <h2
            id="families-heading"
            className="font-display text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.08] tracking-[-0.025em]"
          >
            Built with parents and guardians at the table from day one
          </h2>
          <p className="mt-5 text-[1.03rem] text-text-muted leading-[1.68] max-w-[50ch]">
            A student record should never require chasing screenshots across chat groups. Parent
            and guardian access is designed as a core Version 1 role—giving families one calm,
            explicitly linked view of attendance, marks, assignments, schedules, and official
            institution notices.
          </p>
          <p className="mt-4 text-[0.96rem] text-text-muted leading-[1.65] max-w-[50ch]">
            Strict ownership checks in the API design ensure each guardian sees only the children
            explicitly linked by the institution—never peer lists or unrelated records.
          </p>
        </div>
      </div>
    </section>
  );
}
