import { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  Clock,
  GraduationCap,
  Shield,
  Users
} from "lucide-react";
import { BrandMark } from "../../components/ui/BrandMark";
import { buttonClasses } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/Surface";
import { LandingNavbar } from "./LandingNavbar";
import { EcosystemSection } from "./EcosystemSection";
import { WorkspacesSection } from "./WorkspacesSection";
import { OperationsSection } from "./OperationsSection";
import { FamiliesSection } from "./FamiliesSection";

const AVAILABLE_NOW = [
  "Six role-specific dashboards backed by scoped server-side aggregations",
  "Daily/period attendance registers with leave flags and audited corrections",
  "Conflict-aware timetables, assignments, notices, and RFC 5545 .ics calendar export",
  "Spreadsheet-style marks entry with approval and publication gating",
  "Print-ready academic reports and formula-safe CSV exports",
  "OWASP scrypt hashing, encrypted TOTP MFA, and HttpOnly CSRF-protected sessions"
];

const SCHEDULED_NEXT = [
  "Configurable institution hierarchies for both schools and colleges",
  "No paid email API required — in-app notices and admin-assisted reset tokens",
  "Text and validated link submissions — no third-party file bucket required",
  "Zero production data in the browser-local interactive public demo"
];

export function LandingPage() {
  const heroRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"]
  });

  // Subtle GPU-composited scroll parallax on the hero ledger artifact
  const sheetY = useTransform(scrollYProgress, [0, 1], [0, prefersReducedMotion ? 0 : 42]);
  const noteY = useTransform(scrollYProgress, [0, 1], [0, prefersReducedMotion ? 0 : -24]);

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <LandingNavbar />

      <main id="main-content" className="flex-1">
        {/* Section 1 — Editorial Hero */}
        <section
          ref={heroRef}
          aria-labelledby="hero-heading"
          className="relative overflow-x-clip py-14 sm:py-22 lg:py-26"
        >
          <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
              className="lg:col-span-7"
            >
              <h1
                id="hero-heading"
                className="font-display text-[clamp(2.55rem,5.4vw,4.35rem)] font-medium leading-[1.04] tracking-[-0.03em] text-text max-w-[16ch]"
              >
                Every classroom, desk, and family on one calm ledger.
              </h1>

              <p className="mt-6 text-[1.08rem] sm:text-[1.15rem] text-text-muted leading-[1.65] max-w-[52ch]">
                An academic management platform built for both schools and colleges—bringing student
                records, daily registers, coursework, and parent communication into one coherent
                workspace.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link to="/demo" className={buttonClasses("primary", "lg")}>
                  Launch interactive demo
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link to="/login" className={buttonClasses("outline", "lg")}>
                  Sign in to workspace
                </Link>
              </div>

              <p className="mt-6 text-[0.85rem] text-text-subtle flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2.5 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-accent-text shrink-0" aria-hidden="true" />
                  Scholia Academic OS — The operating system for modern education.
                </span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span>Isolated demo uses fictional data only</span>
              </p>
            </motion.div>

            {/* Original tactile academic artifact composition */}
            <div className="lg:col-span-5 relative pt-2 lg:pt-0">
              <motion.div
                style={{ y: sheetY }}
                className="rounded-[var(--radius-xl)] border border-border bg-surface p-5 sm:p-6 shadow-[var(--shadow-lg)]"
              >
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-border-subtle">
                  <div>
                    <p className="text-[0.82rem] text-text-muted">Academic record snapshot</p>
                    <p className="font-display text-[1.25rem] font-medium text-text mt-0.5">
                      Term III · 2026–2027
                    </p>
                  </div>
                  <StatusBadge tone="accent">Sample</StatusBadge>
                </div>

                <div className="mt-4 space-y-2.5">
                  {[
                    { code: "SCH-10A", label: "Grade 10 · Section A", role: "Homeroom register" },
                    { code: "COL-CS3", label: "B.Sc CS · Semester III", role: "Lab batch ledger" },
                    { code: "FAM-014", label: "Linked guardian digest", role: "Read-only access" }
                  ].map((item) => (
                    <div
                      key={item.code}
                      className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-subtle bg-bg/75 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[0.9rem] font-medium text-text truncate">{item.label}</p>
                        <p className="text-[0.78rem] text-text-muted">{item.role}</p>
                      </div>
                      <span className="font-mono text-[0.74rem] text-accent-text bg-accent-soft px-2 py-0.5 rounded-[var(--radius-sm)] shrink-0 tabular-nums">
                        {item.code}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 pt-4 border-t border-border-subtle flex items-center justify-between text-[0.8rem] text-text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-accent-text" aria-hidden="true" />
                    School &amp; college ready
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-secondary-text" aria-hidden="true" />6 v1 roles
                  </span>
                </div>
              </motion.div>

              {/* Secondary floating parchment note */}
              <motion.div
                style={{ y: noteY }}
                aria-hidden="true"
                className="hidden sm:flex items-center gap-3 mt-4 ml-auto max-w-[290px] rounded-[var(--radius-lg)] border border-border bg-surface-alt px-4 py-3 shadow-[var(--shadow-md)]"
              >
                <span className="w-8 h-8 rounded-[var(--radius-sm)] bg-secondary-soft text-secondary-text inline-flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-4 h-4" />
                </span>
                <div className="text-[0.8rem] leading-snug">
                  <p className="font-medium text-text">Existing CRUD preserved</p>
                  <p className="text-text-muted">Student records flow intact</p>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Section 2 — One Academic Ecosystem (Sticky School / College Explorer) */}
        <EcosystemSection />

        {/* Section 3 — Connected Academic Workspaces (6 Roles) */}
        <WorkspacesSection />

        {/* Section 4 — Academic Operations in Action (Forest Green Editorial Band) */}
        <OperationsSection />

        {/* Section 5 — Families & Education (Parent v1 Spotlight) */}
        <FamiliesSection />

        {/* Section 6 — Honest Delivery Status */}
        <section
          aria-labelledby="status-heading"
          className="py-20 sm:py-24 border-b border-border-subtle"
        >
          <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
            <div className="max-w-[58ch] mb-12">
              <h2
                id="status-heading"
                className="font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-medium leading-[1.1] tracking-[-0.025em]"
              >
                Calm architecture, practical defaults
              </h2>
              <p className="mt-3.5 text-[1rem] text-text-muted leading-[1.65]">
                Designed for real school and college operations on zero-cost infrastructure, with
                transparent boundaries between public demo previews and authenticated records.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="scroll-reveal-card rounded-[var(--radius-xl)] border border-border bg-surface p-6 sm:p-7">
                <StatusBadge tone="success">Core platform</StatusBadge>
                <h3 className="font-display text-[1.4rem] font-medium mt-4">
                  Complete academic operations
                </h3>
                <ul className="mt-4 space-y-2.5 list-none p-0 m-0">
                  {AVAILABLE_NOW.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[0.9375rem] text-text">
                      <Check className="w-4 h-4 text-success shrink-0 mt-1" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  <Link to="/demo" className={buttonClasses("outline", "sm")}>
                    Try interactive demo
                  </Link>
                </div>
              </div>

              <div className="scroll-reveal-card rounded-[var(--radius-xl)] border border-border bg-surface-alt/55 p-6 sm:p-7">
                <StatusBadge tone="info">Platform principles</StatusBadge>
                <h3 className="font-display text-[1.4rem] font-medium mt-4">
                  Built without hidden costs
                </h3>
                <ul className="mt-4 space-y-3 list-none p-0 m-0">
                  {SCHEDULED_NEXT.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-[0.9375rem] text-text-muted">
                      <Clock className="w-4 h-4 text-bronze-text shrink-0 mt-1" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-6 text-[0.84rem] text-text-subtle leading-relaxed">
                  No fabricated usage stats, fake testimonials, or unrequested third-party trackers.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 7 — Closing Invitation */}
        <section className="py-18 sm:py-24 bg-bg">
          <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
            <div className="rounded-[var(--radius-xl)] bg-[var(--surface-inverted)] text-[var(--text-inverted)] px-6 py-12 sm:px-12 sm:py-16 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-[54ch]">
                <h2 className="font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-medium leading-[1.08] tracking-[-0.025em] text-[var(--text-inverted)]">
                  Walk through all six workspaces in minutes
                </h2>
                <p className="mt-3.5 text-[1rem] text-[var(--text-inverted-muted)] leading-[1.65]">
                  Switch between school and college scenarios, cycle live attendance registers, and
                  preview leadership analytics safely inside your browser.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  to="/demo"
                  className="min-h-[48px] px-6 inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--palette-ivory)] text-[var(--palette-charcoal)] font-medium text-[0.95rem] hover:bg-[var(--palette-parchment)] no-underline transition-colors"
                >
                  Open live demo
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="min-h-[48px] px-5 inline-flex items-center justify-center rounded-[var(--radius-md)] border border-white/30 text-[var(--text-inverted)] font-medium text-[0.95rem] hover:bg-white/10 no-underline transition-colors"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-12">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-border-subtle">
            <div className="sm:col-span-2">
              <BrandMark subtitle="Academic OS" />
              <p className="mt-4 text-[0.9rem] text-text-muted max-w-[44ch] leading-relaxed">
                The operating system for modern education—unifying school and college hierarchies,
                daily registers, exams, coursework, reports, and consent-gated family access.
              </p>
            </div>
            <div>
              <h3 className="text-[0.875rem] font-semibold text-text mb-3">Platform</h3>
              <ul className="space-y-2 list-none p-0 m-0 text-[0.875rem]">
                <li>
                  <a href="#ecosystem" className="text-text-muted hover:text-text no-underline">
                    School &amp; college model
                  </a>
                </li>
                <li>
                  <a href="#workspaces" className="text-text-muted hover:text-text no-underline">
                    Six user roles
                  </a>
                </li>
                <li>
                  <a href="#operations" className="text-text-muted hover:text-text no-underline">
                    Operations workflow
                  </a>
                </li>
                <li>
                  <a href="#families" className="text-text-muted hover:text-text no-underline">
                    Parent &amp; guardian access
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-[0.875rem] font-semibold text-text mb-3">Access</h3>
              <ul className="space-y-2 list-none p-0 m-0 text-[0.875rem]">
                <li>
                  <Link to="/demo" className="text-text-muted hover:text-text no-underline">
                    Interactive public demo
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="text-text-muted hover:text-text no-underline">
                    Institutional sign in
                  </Link>
                </li>
                <li>
                  <Link to="/reset-password" className="text-text-muted hover:text-text no-underline">
                    Password recovery
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[0.8125rem] text-text-subtle">
            <p className="m-0">Scholia Academic OS · Zero-cost-first architecture · WCAG 2.2 AA oriented.</p>
            <p className="m-0">Public demo runs locally with fictional data.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
