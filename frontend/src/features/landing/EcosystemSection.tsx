import { useState } from "react";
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
    note: "Organizes K–12 campuses by class standards, sections, and shared subjects.",
    nodes: [
      { level: "01 · Institution", example: "Riverbend Public School", detail: "Single-campus configuration with clean academic boundaries" },
      { level: "02 · Academic Year", example: "2026–2027", detail: "Archives prior terms without overwriting historical attendance or marks" },
      { level: "03 · Standard / Class", example: "Grade 10", detail: "Defines curriculum level, promotion rules, and class coordinators" },
      { level: "04 · Section", example: "Section A · Room 204", detail: "Homeroom cohort linked to daily attendance registers and guardians" },
      { level: "05 · Subject", example: "Mathematics · PHY-10", detail: "Connects assigned teacher, syllabus plan, assignments, and exams" }
    ]
  },
  college: {
    heading: "College structure",
    note: "Balances degree departments, programmes, semesters, lab batches, and electives.",
    nodes: [
      { level: "01 · Institution", example: "Northbridge Institute of Studies", detail: "Central registry for academic calendar, offices, and permissions" },
      { level: "02 · Department", example: "Computer Science", detail: "HOD ownership over faculty allocation and internal assessments" },
      { level: "03 · Programme", example: "B.Sc. Computer Science", detail: "Degree track spanning multiple years and credit requirements" },
      { level: "04 · Academic Year", example: "2026–2027", detail: "Anchors enrollment cycles and institutional reporting windows" },
      { level: "05 · Semester", example: "Semester III", detail: "Tracks term-scoped courses, timetables, and exam publications" },
      { level: "06 · Batch", example: "Batch A (Lab Group 1)", detail: "Splits large cohorts for practical sessions and attendance logs" },
      { level: "07 · Subject", example: "Data Structures · CS-301", detail: "Links lectures, lab submissions, internal marks, and final grades" }
    ]
  }
};

export function EcosystemSection() {
  const [mode, setMode] = useState<InstitutionType>("school");
  const active = STRUCTURES[mode];

  return (
    <section
      id="ecosystem"
      aria-labelledby="ecosystem-heading"
      className="py-16 sm:py-22 bg-surface-alt/45 border-b border-border-subtle"
    >
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-[calc(var(--nav-height)+2rem)]">
          <h2
            id="ecosystem-heading"
            className="font-display text-[clamp(1.85rem,3.6vw,2.75rem)] font-medium leading-[1.08] tracking-[-0.025em] text-text m-0"
          >
            One schema that speaks both school and college
          </h2>
          <p className="mt-4 text-[0.98rem] text-text-muted leading-[1.65] max-w-[44ch]">
            Scholia models academic hierarchy as configuration rather than hardcoded classrooms—so
            primary schools, senior secondary campuses, and degree colleges share one durable ledger.
          </p>

          <div className="mt-7">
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

          <p className="mt-4 text-[0.875rem] text-text-subtle leading-relaxed max-w-[42ch] m-0">
            {active.note}
          </p>
        </div>

        {/* Typographic vertical indent rail — zero nested cards */}
        <div className="lg:col-span-7">
          <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-border">
            <span className="text-[0.9rem] font-semibold text-text">{active.heading}</span>
            <span className="font-mono text-[0.75rem] text-text-subtle tabular-nums">
              {active.nodes.length} levels
            </span>
          </div>

          <ol
            key={mode}
            className="panel-swap relative border-l border-border-strong/50 pl-5 sm:pl-7 divide-y divide-border-subtle list-none m-0 py-1"
          >
            {active.nodes.map((node, index) => (
              <li
                key={node.level}
                className="relative py-3.5"
                style={{ paddingLeft: `min(${index * 10}px, 36px)` }}
              >
                <span
                  aria-hidden="true"
                  className="absolute left-[-21px] sm:left-[-29px] top-1/2 -translate-y-1/2 h-px bg-border-strong/60"
                  style={{ width: `calc(14px + min(${index * 10}px, 36px))` }}
                />
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-4 gap-y-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="font-mono text-[0.74rem] text-accent-text tabular-nums shrink-0">
                      {node.level}
                    </span>
                    <span className="text-[0.95rem] font-medium text-text">{node.example}</span>
                  </div>
                </div>
                <p className="text-[0.84rem] text-text-muted mt-0.5 leading-snug m-0">
                  {node.detail}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
