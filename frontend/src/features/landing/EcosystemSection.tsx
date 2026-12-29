import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BookOpen, Building2, ChevronDown, GraduationCap, Layers } from "lucide-react";
import type { InstitutionType } from "../../types/academic";
import { Tabs } from "../../components/ui/Tabs";

interface StructureNode {
  level: string;
  example: string;
  detail: string;
}

const STRUCTURES: Record<InstitutionType, { heading: string; note: string; nodes: StructureNode[] }> = {
  school: {
    heading: "School structure",
    note: "Fits K–12 schools organizing students by class standards, sections, and shared subjects.",
    nodes: [
      { level: "Institution", example: "Riverbend Public School", detail: "Single-campus configuration ready for future multi-branch growth" },
      { level: "Academic Year", example: "2026–2027", detail: "Archives prior terms without overwriting historical attendance or marks" },
      { level: "Standard / Class", example: "Grade 10", detail: "Defines curriculum level, promotion rules, and class coordinators" },
      { level: "Section", example: "Section A · Room 204", detail: "Homeroom cohort linked to daily attendance registers and guardians" },
      { level: "Subject", example: "Mathematics · PHY-10", detail: "Connects assigned teacher, syllabus plan, assignments, and exams" }
    ]
  },
  college: {
    heading: "College structure",
    note: "Fits higher-education departments balancing programmes, semesters, lab batches, and electives.",
    nodes: [
      { level: "Institution", example: "Northbridge Institute of Studies", detail: "Central registry for academic calendar, offices, and permissions" },
      { level: "Department", example: "Computer Science", detail: "HOD ownership over faculty allocation and internal assessments" },
      { level: "Programme", example: "B.Sc. Computer Science", detail: "Degree track spanning multiple years and credit requirements" },
      { level: "Academic Year", example: "2026–2027", detail: "Anchors enrollment cycles and regulatory reporting windows" },
      { level: "Semester", example: "Semester III", detail: "Tracks term-scoped courses, timetables, and exam publications" },
      { level: "Batch", example: "Batch A (Lab Group 1)", detail: "Splits large cohorts for practical sessions and attendance logs" },
      { level: "Subject", example: "Data Structures · CS-301", detail: "Links lectures, lab submissions, internal marks, and final grades" }
    ]
  }
};

export function EcosystemSection() {
  const [mode, setMode] = useState<InstitutionType>("school");
  const prefersReducedMotion = useReducedMotion();
  const active = STRUCTURES[mode];

  return (
    <section
      id="ecosystem"
      aria-labelledby="ecosystem-heading"
      className="py-20 sm:py-28 border-t border-border-subtle bg-surface-alt/45"
    >
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-12 lg:gap-16 items-start">
        {/* Sticky narrative column on desktop */}
        <div className="lg:col-span-5 lg:sticky lg:top-[calc(var(--nav-height)+2.5rem)]">
          <h2
            id="ecosystem-heading"
            className="font-display text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.08] tracking-[-0.025em] text-text"
          >
            One schema that speaks both school and college
          </h2>
          <p className="mt-5 text-[1.03rem] text-text-muted leading-[1.68] max-w-[46ch]">
            Most student tools hardcode classrooms and break the moment a department adds semesters
            or lab batches. Scholia models academic hierarchy as configuration, so the same core
            records serve primary schools, senior secondary campuses, and degree colleges.
          </p>

          <div className="mt-8">
            <Tabs<InstitutionType>
              ariaLabel="Institution structure type"
              value={mode}
              onChange={setMode}
              options={[
                { id: "school", label: "School hierarchy" },
                { id: "college", label: "College hierarchy" }
              ]}
            />
          </div>

          <p className="mt-5 text-[0.875rem] text-text-subtle leading-relaxed flex items-start gap-2.5 max-w-[44ch]">
            {mode === "school" ? (
              <BookOpen className="w-4 h-4 shrink-0 mt-0.5 text-accent-text" aria-hidden="true" />
            ) : (
              <GraduationCap className="w-4 h-4 shrink-0 mt-0.5 text-accent-text" aria-hidden="true" />
            )}
            <span>{active.note}</span>
          </p>
        </div>

        {/* Interactive hierarchy stack */}
        <div className="lg:col-span-7">
          <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 sm:p-7 shadow-[var(--shadow-md)]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-border-subtle">
              <div className="flex items-center gap-2 text-text font-medium">
                {mode === "school" ? (
                  <Building2 className="w-4 h-4 text-accent-text" aria-hidden="true" />
                ) : (
                  <Layers className="w-4 h-4 text-accent-text" aria-hidden="true" />
                )}
                <span>{active.heading}</span>
              </div>
              <span className="text-[0.8rem] text-text-muted tabular-nums">
                {active.nodes.length} configurable levels
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.ol
                key={mode}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
                className="flex flex-col gap-0 list-none m-0 p-0"
              >
                {active.nodes.map((node, index) => (
                  <li key={node.level} className="relative">
                    <div
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 rounded-[var(--radius-md)] border border-border-subtle bg-bg/70 px-4 py-3.5"
                      style={{
                        marginLeft: `min(${index * 10}px, 32px)`
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[0.75rem] font-medium text-accent-text tabular-nums">
                            {node.level}
                          </span>
                          <span className="text-[0.9375rem] font-medium text-text">
                            {node.example}
                          </span>
                        </div>
                        <p className="text-[0.84rem] text-text-muted mt-0.5 leading-snug">
                          {node.detail}
                        </p>
                      </div>
                    </div>
                    {index < active.nodes.length - 1 && (
                      <div
                        className="flex items-center h-5 text-border-strong"
                        style={{ marginLeft: `calc(min(${index * 10}px, 32px) + 18px)` }}
                        aria-hidden="true"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </li>
                ))}
              </motion.ol>
            </AnimatePresence>

            <p className="mt-5 pt-4 border-t border-border-subtle text-[0.8125rem] text-text-subtle">
              Configurable per institution at setup—one unified platform serves both school and college structures.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
