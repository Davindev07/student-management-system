import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  HelpCircle,
  Search,
  X
} from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { buttonClasses } from "../../components/ui/Button";
import { Input } from "../../components/ui/FormControls";
import { SITE_CONFIG } from "../../config/siteConfig";
import { cn } from "../../lib/utils";
import {
  GUIDE_FAQS,
  GUIDE_SECTIONS,
  ROLE_CAPABILITY_MATRIX,
  THREE_PATHS_SUMMARY,
  type GuideSectionId,
  type GuideTopic
} from "./userGuideData";

const QUICK_START_KEY = "scholia-guide-quickstart-dismissed";

function readQuickStartDismissed(): boolean {
  try {
    return window.localStorage.getItem(QUICK_START_KEY) === "true";
  } catch {
    return false;
  }
}

function writeQuickStartDismissed(dismissed: boolean): void {
  try {
    if (dismissed) window.localStorage.setItem(QUICK_START_KEY, "true");
    else window.localStorage.removeItem(QUICK_START_KEY);
  } catch {
    // Ignore storage errors
  }
}

function renderLinkedText(text: string): ReactNode {
  const tokenRe = /(\/(?:login|register|reset-password|demo|pricing|contact|security|privacy|terms|help)(?:\?[a-zA-Z0-9=&_-]+|#[a-zA-Z0-9_-]+)?|\/platform(?:\/[a-z]+)?)/g;
  const parts = text.split(tokenRe);
  if (parts.length === 1) return text;
  return parts.map((part, idx) =>
    part.startsWith("/") && idx % 2 === 1 ? (
      <Link
        key={`${part}-${idx}`}
        to={part}
        className="text-accent-text font-medium underline underline-offset-2 hover:text-text"
      >
        {part}
      </Link>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function UserGuidePage() {
  const { hash } = useLocation();
  const [query, setQuery] = useState("");
  const [activeSection, setActiveSection] = useState<GuideSectionId | "all">("all");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickStartHidden, setQuickStartHidden] = useState<boolean>(() => readQuickStartDismissed());

  // Jump cleanly to hashed topic/section anchors on initial load or link clicks
  useEffect(() => {
    if (!hash) return;
    const targetId = hash.slice(1);
    const timer = window.setTimeout(() => {
      const matchingSection = GUIDE_SECTIONS.find(
        (s) => s.id === targetId || s.topics.some((t) => t.id === targetId)
      );
      if (matchingSection) {
        setActiveSection("all");
      }
      window.requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [hash]);

  const topicLookup = useMemo(() => {
    const map = new Map<string, { title: string; sectionId: GuideSectionId }>();
    for (const s of GUIDE_SECTIONS) {
      for (const t of s.topics) {
        map.set(t.id, { title: t.title, sectionId: s.id });
      }
    }
    return map;
  }, []);

  const trimmed = query.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    return GUIDE_SECTIONS.filter((sec) => activeSection === "all" || sec.id === activeSection)
      .map((sec) => {
        if (!trimmed) return sec;
        const topics = sec.topics.filter((t) => {
          const hay = [
            sec.title,
            t.title,
            t.summary,
            t.permissions,
            t.prerequisites ?? "",
            t.outcome,
            t.availabilityNote ?? "",
            ...t.steps,
            ...t.keywords
          ]
            .join(" ")
            .toLowerCase();
          return hay.includes(trimmed);
        });
        return { ...sec, topics };
      })
      .filter((sec) => sec.topics.length > 0);
  }, [activeSection, trimmed]);

  const filteredFaqs = useMemo(() => {
    const bySection = GUIDE_FAQS.filter(
      (f) => activeSection === "all" || f.sectionId === activeSection
    );
    if (!trimmed) return bySection;
    return bySection.filter((f) =>
      `${f.question} ${f.answer}`.toLowerCase().includes(trimmed)
    );
  }, [activeSection, trimmed]);

  const totalTopicMatches = filteredSections.reduce((sum, s) => sum + s.topics.length, 0);

  const toggleQuickStart = (dismiss: boolean) => {
    setQuickStartHidden(dismiss);
    writeQuickStartDismissed(dismiss);
  };

  const jumpToSection = (id: GuideSectionId | "all") => {
    setActiveSection(id);
    setMobileMenuOpen(false);
    if (id !== "all") {
      window.setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 30);
    }
  };

  const renderTopic = (topic: GuideTopic) => (
    <article
      key={topic.id}
      id={topic.id}
      className="scroll-mt-[calc(var(--nav-height)+1.5rem)] py-6 border-t border-border-subtle first:border-t-0 first:pt-2 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 max-w-[64ch]">
          <h3 className="font-display text-[1.28rem] sm:text-[1.38rem] font-medium leading-snug text-text m-0">
            {topic.title}
          </h3>
          <p className="mt-1.5 text-[0.94rem] text-text-muted leading-relaxed m-0">
            {renderLinkedText(topic.summary)}
          </p>
        </div>
        {topic.tryItHref && topic.tryItLabel && (
          <Link
            to={topic.tryItHref}
            className={buttonClasses("outline", "sm", "shrink-0 self-start whitespace-nowrap")}
          >
            {topic.tryItLabel}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-[0.86rem] m-0">
        <div>
          <dt className="font-medium text-text inline">Who can use this: </dt>
          <dd className="text-text-muted inline m-0">{topic.permissions}</dd>
        </div>
        {topic.prerequisites && (
          <div>
            <dt className="font-medium text-text inline">Before you start: </dt>
            <dd className="text-text-muted inline m-0">{topic.prerequisites}</dd>
          </div>
        )}
      </dl>

      <ol className="list-decimal pl-5 space-y-1.5 text-[0.92rem] text-text leading-relaxed max-w-[68ch] m-0">
        {topic.steps.map((step) => (
          <li key={step}>{renderLinkedText(step)}</li>
        ))}
      </ol>

      <p className="text-[0.89rem] text-text-muted leading-relaxed max-w-[68ch] m-0">
        <strong className="font-medium text-text">Result: </strong>
        {renderLinkedText(topic.outcome)}
      </p>

      {topic.availabilityNote && (
        <p className="rounded-[var(--radius-md)] border border-border bg-surface-alt/55 px-4 py-2.5 text-[0.84rem] text-text-muted leading-relaxed max-w-[68ch] m-0">
          <strong className="font-medium text-text">Good to know: </strong>
          {renderLinkedText(topic.availabilityNote)}
        </p>
      )}

      {topic.relatedIds && topic.relatedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.82rem] pt-1">
          <span className="text-text-subtle">Related:</span>
          {topic.relatedIds.map((rid) => {
            const rel = topicLookup.get(rid);
            if (!rel) return null;
            return (
              <a
                key={rid}
                href={`#${rid}`}
                onClick={() => setActiveSection("all")}
                className="text-accent-text hover:underline underline-offset-4 no-underline"
              >
                {rel.title}
              </a>
            );
          })}
        </div>
      )}
    </article>
  );

  return (
    <PublicLayout>
      <section className="py-10 sm:py-16">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          {/* Editorial masthead */}
          <div className="max-w-[64ch] pb-8 border-b border-border">
            <h1 className="font-display text-[clamp(2.1rem,4.4vw,3.3rem)] font-medium leading-[1.06] tracking-[-0.03em] text-text m-0">
              Scholia User Guide
            </h1>
            <p className="mt-3 text-[1rem] text-text-muted leading-[1.65] m-0">
              Clear, step-by-step instructions for administrators, principals, HODs, teachers,
              students, and parents. Every topic reflects what Scholia actually does today.
            </p>

            {/* Instant documentation search */}
            <div className="mt-6 flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="relative flex-1 max-w-lg">
                <label htmlFor="guide-search" className="visually-hidden">
                  Search the Scholia User Guide
                </label>
                <Search
                  className="w-4 h-4 text-text-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <Input
                  id="guide-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search (e.g. MFA, marks, parent)"
                  className="pl-10 pr-9"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-text-muted hover:text-text cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              {trimmed && (
                <p role="status" aria-live="polite" className="text-[0.84rem] text-text-muted m-0">
                  {totalTopicMatches} topic{totalTopicMatches === 1 ? "" : "s"} &amp;{" "}
                  {filteredFaqs.length} FAQ{filteredFaqs.length === 1 ? "" : "s"} found
                </p>
              )}
            </div>
          </div>

          {/* Optional, skippable Quick Start orientation */}
          {!quickStartHidden ? (
            <div
              role="region"
              aria-label="Quick start orientation"
              className="mt-8 rounded-[var(--radius-lg)] border border-border bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-[58ch]">
                  <h2 className="font-display text-[1.25rem] font-medium text-text m-0">
                    New to Scholia? Three ways to start
                  </h2>
                  <p className="text-[0.88rem] text-text-muted mt-1 m-0">
                    Sample workspaces and the public demo stay completely separate from real school records.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleQuickStart(true)}
                  className="text-[0.82rem] font-medium text-text-muted hover:text-text bg-transparent border-0 p-1 cursor-pointer underline underline-offset-4"
                >
                  Skip &amp; hide
                </button>
              </div>

              <div className="mt-5 grid md:grid-cols-3 gap-px bg-border-subtle border border-border rounded-[var(--radius-md)] overflow-hidden">
                {THREE_PATHS_SUMMARY.map((path, idx) => (
                  <div key={path.id} className="bg-bg p-4 flex flex-col justify-between gap-3">
                    <div>
                      <p className="font-mono text-[0.72rem] text-accent-text m-0">
                        Path {idx + 1}
                      </p>
                      <h3 className="font-display text-[1.12rem] font-medium text-text mt-1 m-0">
                        {path.title}
                      </h3>
                      <p className="text-[0.83rem] text-text-muted mt-1.5 m-0 leading-snug">
                        {path.accountNeeded}. {path.dataType}.
                      </p>
                      <p className="text-[0.78rem] text-text-subtle mt-1 m-0">
                        {path.expiry}
                      </p>
                    </div>
                    <Link
                      to={path.href}
                      className="inline-flex items-center gap-1.5 text-[0.84rem] font-medium text-accent-text hover:underline no-underline"
                    >
                      {path.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <button
                type="button"
                onClick={() => toggleQuickStart(false)}
                className="inline-flex items-center gap-1.5 text-[0.82rem] font-medium text-accent-text hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Show quick start comparison
              </button>
            </div>
          )}

          {/* Mobile section picker */}
          <div className="lg:hidden mt-6">
            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="w-full min-h-[44px] px-4 rounded-[var(--radius-md)] border border-border bg-surface text-text text-[0.9rem] font-medium flex items-center justify-between gap-2 cursor-pointer"
            >
              <span>
                Section:{" "}
                {activeSection === "all"
                  ? "All guide topics"
                  : GUIDE_SECTIONS.find((s) => s.id === activeSection)?.navLabel}
              </span>
              <ChevronDown
                className={cn(
                  "w-4 h-4 text-text-muted transition-transform",
                  mobileMenuOpen && "rotate-180"
                )}
                aria-hidden="true"
              />
            </button>
            {mobileMenuOpen && (
              <nav
                aria-label="Guide sections"
                className="mt-2 rounded-[var(--radius-md)] border border-border bg-surface p-2 grid grid-cols-2 gap-1"
              >
                <button
                  type="button"
                  onClick={() => jumpToSection("all")}
                  className={cn(
                    "min-h-[38px] px-3 rounded-[var(--radius-sm)] text-left text-[0.84rem] font-medium cursor-pointer",
                    activeSection === "all"
                      ? "bg-accent-soft text-accent-text"
                      : "text-text-muted hover:bg-surface-alt"
                  )}
                >
                  All topics
                </button>
                {GUIDE_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpToSection(sec.id)}
                    className={cn(
                      "min-h-[38px] px-3 rounded-[var(--radius-sm)] text-left text-[0.84rem] font-medium cursor-pointer",
                      activeSection === sec.id
                        ? "bg-accent-soft text-accent-text"
                        : "text-text-muted hover:bg-surface-alt"
                    )}
                  >
                    {sec.navLabel}
                  </button>
                ))}
                <a
                  href="#faq"
                  onClick={() => {
                    setActiveSection("all");
                    setMobileMenuOpen(false);
                  }}
                  className="min-h-[38px] px-3 rounded-[var(--radius-sm)] flex items-center text-[0.84rem] font-medium text-text-muted hover:bg-surface-alt no-underline"
                >
                  FAQs
                </a>
              </nav>
            )}
          </div>

          {/* Main documentation two-column layout */}
          <div className="mt-8 lg:mt-10 grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Desktop sticky TOC */}
            <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-[calc(var(--nav-height)+1.75rem)] space-y-6">
              <nav aria-label="User guide sections" className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => jumpToSection("all")}
                  aria-current={activeSection === "all" ? "true" : undefined}
                  className={cn(
                    "w-full text-left px-3 py-2 rounded-[var(--radius-md)] text-[0.875rem] font-medium cursor-pointer transition-colors",
                    activeSection === "all"
                      ? "bg-accent-soft text-accent-text"
                      : "text-text-muted hover:bg-surface-alt hover:text-text"
                  )}
                >
                  All guide topics
                </button>
                {GUIDE_SECTIONS.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => jumpToSection(sec.id)}
                    aria-current={activeSection === sec.id ? "true" : undefined}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-[var(--radius-md)] text-[0.875rem] font-medium cursor-pointer transition-colors flex items-center justify-between gap-2",
                      activeSection === sec.id
                        ? "bg-accent-soft text-accent-text"
                        : "text-text-muted hover:bg-surface-alt hover:text-text"
                    )}
                  >
                    <span className="truncate">{sec.navLabel}</span>
                    <span className="font-mono text-[0.72rem] text-text-subtle tabular-nums">
                      {sec.topics.length}
                    </span>
                  </button>
                ))}
                <a
                  href="#role-matrix"
                  onClick={() => setActiveSection("all")}
                  className="block px-3 py-2 rounded-[var(--radius-md)] text-[0.875rem] font-medium text-text-muted hover:bg-surface-alt hover:text-text no-underline"
                >
                  Role access matrix
                </a>
                <a
                  href="#faq"
                  onClick={() => setActiveSection("all")}
                  className="block px-3 py-2 rounded-[var(--radius-md)] text-[0.875rem] font-medium text-text-muted hover:bg-surface-alt hover:text-text no-underline"
                >
                  Common FAQs
                </a>
              </nav>
            </aside>

            {/* Guide content */}
            <div className="lg:col-span-9 min-w-0 space-y-12">
              {filteredSections.length === 0 && filteredFaqs.length === 0 ? (
                <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-8 text-center space-y-3">
                  <HelpCircle className="w-7 h-7 text-text-muted mx-auto" aria-hidden="true" />
                  <h2 className="font-display text-[1.35rem] font-medium m-0">
                    No matching topics found
                  </h2>
                  <p className="text-[0.9rem] text-text-muted m-0">
                    Try simpler keywords like &ldquo;attendance&rdquo;, &ldquo;marks&rdquo;,
                    &ldquo;invite&rdquo;, &ldquo;MFA&rdquo;, or &ldquo;parent&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setActiveSection("all");
                    }}
                    className={buttonClasses("outline", "sm", "mx-auto")}
                  >
                    Show all guide topics
                  </button>
                </div>
              ) : (
                filteredSections.map((sec) => (
                  <section
                    key={sec.id}
                    id={sec.id}
                    aria-labelledby={`heading-${sec.id}`}
                    className="scroll-mt-[calc(var(--nav-height)+1.5rem)]"
                  >
                    <div className="pb-4 border-b border-border">
                      <h2
                        id={`heading-${sec.id}`}
                        className="font-display text-[clamp(1.6rem,3vw,2.15rem)] font-medium tracking-[-0.02em] text-text m-0"
                      >
                        {sec.title}
                      </h2>
                      <p className="mt-1.5 text-[0.95rem] text-text-muted leading-relaxed max-w-[65ch] m-0">
                        {sec.intro}
                      </p>
                    </div>
                    <div className="mt-2">{sec.topics.map(renderTopic)}</div>
                  </section>
                ))
              )}

              {/* Visual inline workflow & permission matrix */}
              {!trimmed && activeSection === "all" && (
                <section
                  id="role-matrix"
                  aria-labelledby="heading-role-matrix"
                  className="scroll-mt-[calc(var(--nav-height)+1.5rem)] space-y-5"
                >
                  <div className="pb-3 border-b border-border">
                    <h2
                      id="heading-role-matrix"
                      className="font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium tracking-[-0.02em] m-0"
                    >
                      Who can do what (Role access matrix)
                    </h2>
                    <p className="mt-1 text-[0.92rem] text-text-muted max-w-[64ch] m-0">
                      Every permission below is enforced on the server, not only hidden in the menu.
                    </p>
                  </div>

                  {/* Clean horizontal approval flow diagram */}
                  <div
                    role="region"
                    aria-label="Assessment marks approval workflow"
                    className="rounded-[var(--radius-lg)] border border-border bg-surface p-4 sm:p-5"
                  >
                    <p className="text-[0.82rem] font-medium text-text m-0 mb-3">
                      Exam marks publication flow
                    </p>
                    <ol className="list-none p-0 m-0 flex flex-wrap items-center gap-2 text-[0.84rem]">
                      <li className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-border bg-bg font-medium text-text">
                        Draft <span className="text-text-subtle font-normal">(Teacher)</span>
                      </li>
                      <li aria-hidden="true" className="text-text-subtle">→</li>
                      <li className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-warning/40 bg-warning-soft text-warning font-medium">
                        Submitted <span className="font-normal">(Teacher)</span>
                      </li>
                      <li aria-hidden="true" className="text-text-subtle">→</li>
                      <li className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-info/40 bg-info-soft text-info font-medium">
                        Approved <span className="font-normal">(HOD / Admin)</span>
                      </li>
                      <li aria-hidden="true" className="text-text-subtle">→</li>
                      <li className="px-3 py-1.5 rounded-[var(--radius-sm)] border border-success/40 bg-success-soft text-success font-medium">
                        Published <span className="font-normal">(Visible to families)</span>
                      </li>
                    </ol>
                  </div>

                  <div className="border border-border rounded-[var(--radius-lg)] bg-surface overflow-hidden">
                    <div className="table-scroll">
                      <table className="w-full min-w-[700px] border-collapse text-left text-[0.84rem]">
                        <caption className="visually-hidden">
                          Comparison of permissions across all six Scholia roles
                        </caption>
                        <thead className="bg-surface-alt/70 border-b border-border-subtle">
                          <tr>
                            <th scope="col" className="px-4 py-3 font-semibold text-text">Feature</th>
                            <th scope="col" className="px-3 py-3 font-semibold text-text-muted">Admin</th>
                            <th scope="col" className="px-3 py-3 font-semibold text-text-muted">Principal</th>
                            <th scope="col" className="px-3 py-3 font-semibold text-text-muted">HOD</th>
                            <th scope="col" className="px-3 py-3 font-semibold text-text-muted">Teacher</th>
                            <th scope="col" className="px-3 py-3 font-semibold text-text-muted">Student</th>
                            <th scope="col" className="px-3 py-3 font-semibold text-text-muted">Parent</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {ROLE_CAPABILITY_MATRIX.map((row) => (
                            <tr key={row.area}>
                              <th scope="row" className="px-4 py-2.5 font-medium text-text whitespace-nowrap">
                                {row.area}
                              </th>
                              <td className="px-3 py-2.5 text-text-muted">{row.administrator}</td>
                              <td className="px-3 py-2.5 text-text-muted">{row.principal}</td>
                              <td className="px-3 py-2.5 text-text-muted">{row.hod}</td>
                              <td className="px-3 py-2.5 text-text-muted">{row.teacher}</td>
                              <td className="px-3 py-2.5 text-text-muted">{row.student}</td>
                              <td className="px-3 py-2.5 text-text-muted">{row.parent}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {/* Expandable FAQs */}
              {filteredFaqs.length > 0 && (
                <section
                  id="faq"
                  aria-labelledby="heading-guide-faq"
                  className="scroll-mt-[calc(var(--nav-height)+1.5rem)] space-y-4"
                >
                  <div className="pb-3 border-b border-border">
                    <h2
                      id="heading-guide-faq"
                      className="font-display text-[clamp(1.5rem,2.6vw,2rem)] font-medium tracking-[-0.02em] m-0"
                    >
                      Frequently asked questions
                    </h2>
                  </div>

                  <div className="divide-y divide-border border-b border-border">
                    {filteredFaqs.map((item) => (
                      <details key={item.id} className="faq-item py-4">
                        <summary className="flex items-center justify-between gap-4 cursor-pointer text-[0.98rem] font-medium text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-[var(--radius-sm)]">
                          <span>{item.question}</span>
                          <ChevronDown
                            className="faq-chevron w-4 h-4 text-text-muted shrink-0 transition-transform duration-[var(--duration-base)]"
                            aria-hidden="true"
                          />
                        </summary>
                        <p className="mt-2.5 text-[0.92rem] text-text-muted leading-relaxed max-w-[66ch] m-0">
                          {renderLinkedText(item.answer)}
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
              )}

              {/* Support footer band */}
              <div className="pt-6 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-[1.28rem] font-medium text-text m-0">
                    Still have a question?
                  </h2>
                  <p className="text-[0.9rem] text-text-muted mt-1 m-0">
                    Reach{" "}
                    <a
                      href={`mailto:${SITE_CONFIG.supportEmail}`}
                      className="text-accent-text hover:underline no-underline font-medium"
                    >
                      {SITE_CONFIG.supportEmail}
                    </a>{" "}
                    or draft a structured bug report or onboarding request.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 shrink-0">
                  <Link to="/contact?category=support" className={buttonClasses("primary", "sm")}>
                    Contact support
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link to="/demo" className={buttonClasses("outline", "sm")}>
                    Open live demo
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
