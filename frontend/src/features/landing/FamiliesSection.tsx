import { useState } from "react";
import { usePreferences } from "../../context/PreferencesContext";
import { cn } from "../../lib/utils";

interface ChildPreview {
  id: string;
  name: string;
  cohort: string;
  rollNo: string;
  attendance: string;
  coursework: string;
  notice: string;
}

const SAMPLE_CHILDREN: ChildPreview[] = [
  {
    id: "aarav",
    name: "Aarav Menon",
    cohort: "Grade 10 · Section A",
    rollNo: "SCH-10A-04",
    attendance: "Present for recent recorded sessions",
    coursework: "Mathematics worksheet due Friday",
    notice: "Term briefing meeting scheduled next week"
  },
  {
    id: "meera",
    name: "Meera Menon",
    cohort: "Grade 7 · Section B",
    rollNo: "SCH-07B-11",
    attendance: "One approved medical leave logged this month",
    coursework: "Science lab notebook check on Thursday",
    notice: "Annual reading week book list published"
  }
];

export function FamiliesSection() {
  const [selectedId, setSelectedId] = useState(SAMPLE_CHILDREN[0].id);
  const { playCue } = usePreferences();
  const child = SAMPLE_CHILDREN.find((item) => item.id === selectedId) ?? SAMPLE_CHILDREN[0];

  return (
    <section
      id="families"
      aria-labelledby="families-heading"
      className="py-16 sm:py-22 bg-surface-sand/30 border-b border-border-subtle"
    >
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Flat printed guardian digest sheet — zero nested card-in-card */}
        <div className="lg:col-span-6 order-2 lg:order-1">
          <div className="border-t-2 border-accent bg-surface px-5 sm:px-7 py-6 shadow-[var(--shadow-md)]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
              <span className="font-mono text-[0.74rem] uppercase tracking-[0.07em] text-secondary-text">
                Linked guardian digest
              </span>
              <div className="flex gap-1.5" role="group" aria-label="Select linked child preview">
                {SAMPLE_CHILDREN.map((item) => {
                  const selected = item.id === selectedId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        if (item.id !== selectedId) playCue("toggle");
                        setSelectedId(item.id);
                      }}
                      className={cn(
                        "min-h-[34px] px-3 text-[0.82rem] font-medium border-b-2 cursor-pointer bg-transparent transition-colors",
                        selected
                          ? "border-accent text-text"
                          : "border-transparent text-text-muted hover:text-text"
                      )}
                    >
                      {item.name.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div key={child.id} className="panel-swap pt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-border-subtle">
                <div>
                  <h3 className="font-display text-[1.45rem] font-medium text-text m-0">
                    {child.name}
                  </h3>
                  <p className="text-[0.86rem] text-text-muted mt-0.5 m-0">{child.cohort}</p>
                </div>
                <span className="font-mono text-[0.78rem] text-text-subtle tabular-nums">
                  {child.rollNo}
                </span>
              </div>

              <dl className="divide-y divide-border-subtle m-0">
                <div className="py-3 grid sm:grid-cols-[120px_1fr] gap-1 sm:gap-4 items-baseline">
                  <dt className="font-mono text-[0.74rem] uppercase tracking-[0.05em] text-text-subtle">
                    Attendance
                  </dt>
                  <dd className="text-[0.9rem] text-text m-0">{child.attendance}</dd>
                </div>
                <div className="py-3 grid sm:grid-cols-[120px_1fr] gap-1 sm:gap-4 items-baseline">
                  <dt className="font-mono text-[0.74rem] uppercase tracking-[0.05em] text-text-subtle">
                    Upcoming
                  </dt>
                  <dd className="text-[0.9rem] text-text m-0">{child.coursework}</dd>
                </div>
                <div className="py-3 grid sm:grid-cols-[120px_1fr] gap-1 sm:gap-4 items-baseline">
                  <dt className="font-mono text-[0.74rem] uppercase tracking-[0.05em] text-text-subtle">
                    Notice
                  </dt>
                  <dd className="text-[0.9rem] text-text m-0">{child.notice}</dd>
                </div>
              </dl>
            </div>
          </div>
          <p className="mt-3 text-[0.78rem] text-text-subtle m-0">
            Explicit guardian links and adult-student consent are enforced on every authenticated request.
          </p>
        </div>

        {/* Editorial narrative */}
        <div className="lg:col-span-6 order-1 lg:order-2">
          <h2
            id="families-heading"
            className="font-display text-[clamp(1.85rem,3.6vw,2.75rem)] font-medium leading-[1.08] tracking-[-0.025em] m-0"
          >
            Parents and guardians belong in the same calm loop
          </h2>
          <p className="mt-4 text-[0.98rem] text-text-muted leading-[1.68] max-w-[48ch]">
            Tracking school updates should never require chasing screenshots across group chats.
            Families get a dedicated, explicitly linked view of attendance, published marks,
            assignments, and official notices.
          </p>
          <p className="mt-3.5 text-[0.94rem] text-text-muted leading-[1.62] max-w-[48ch] m-0">
            API ownership rules ensure each guardian sees only the students linked to them by the
            institution—never peer lists or draft internal records.
          </p>
        </div>
      </div>
    </section>
  );
}
