import { lazy, Suspense, useEffect } from "react";
import { usePreferences } from "../../context/PreferencesContext";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, ShieldCheck } from "lucide-react";
import { buttonClasses } from "../../components/ui/Button";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { FAQ_ITEMS, PRICING_PLANS, SITE_CONFIG } from "../../config/siteConfig";

// Defer below-the-fold sections so the editorial hero paints with minimal TBT
const LazyBelowFoldSections = lazy(async () => {
  const [eco, work, ops, fam] = await Promise.all([
    import("./EcosystemSection"),
    import("./WorkspacesSection"),
    import("./OperationsSection"),
    import("./FamiliesSection")
  ]);
  const { EcosystemSection } = eco;
  const { WorkspacesSection } = work;
  const { OperationsSection } = ops;
  const { FamiliesSection } = fam;

  return {
    default: function BelowFoldSections() {
      return (
        <>
          <EcosystemSection />
          <WorkspacesSection />
          <OperationsSection />
          <FamiliesSection />
        </>
      );
    }
  };
});

const HERO_REGISTER_SAMPLE = [
  { roll: "10A-01", name: "Aarav Menon", cohort: "Grade 10 · A", status: "Present", pct: "94.2%" },
  { roll: "10A-04", name: "Diya Sharma", cohort: "Grade 10 · A", status: "Present", pct: "96.8%" },
  { roll: "10A-07", name: "Kabir Verma", cohort: "Grade 10 · A", status: "Excused", pct: "88.5%" },
  { roll: "10A-12", name: "Sana Patel", cohort: "Grade 10 · A", status: "Late", pct: "91.0%" },
  { roll: "CS3-04", name: "Meera Nair", cohort: "B.Sc CS · Sem III", status: "Present", pct: "92.6%" }
];

const SECURITY_PILLARS = [
  {
    index: "01",
    title: "HttpOnly sessions & CSRF",
    detail: "Opaque random session tokens stored hashed server-side with SameSite=Lax cookies and Origin validation."
  },
  {
    index: "02",
    title: "Encrypted TOTP MFA",
    detail: "Authenticator secrets encrypted with AES-256-GCM, local QR rendering, and atomic replay protection."
  },
  {
    index: "03",
    title: "Consent-gated records",
    detail: "Deny-by-default six-role RBAC, explicit guardian links, and adult-student consent checks."
  },
  {
    index: "04",
    title: "Zero third-party tracking",
    detail: "No ad pixels, no behavioral analytics scripts, and strict Cache-Control: no-store on all private APIs."
  }
];

const PRICING_LEDGER_ROWS = [
  { label: "Availability", starter: "Available now", institution: "Proposed", enterprise: "Proposed" },
  { label: "School & college model", starter: "Included", institution: "Included", enterprise: "Included" },
  { label: "Six role workspaces", starter: "Included", institution: "Included", enterprise: "Included" },
  { label: "RBAC, CSRF & TOTP MFA", starter: "Included", institution: "Included", enterprise: "Included" },
  { label: "Guided onboarding", starter: "Self-serve demo", institution: "Tailored setup", enterprise: "Dedicated plan" },
  { label: "Multi-campus scope", starter: "Single campus", institution: "On request", enterprise: "Negotiated" }
];

export function LandingPage() {
  const { playCue, scrollSoundEnabled } = usePreferences();

  // Independent opt-in scroll section cues (off by default, 550ms mount guard, 1800ms cooldown)
  useEffect(() => {
    if (!scrollSoundEnabled || typeof IntersectionObserver === "undefined") return;
    const ids = [
      "ecosystem",
      "workspaces",
      "operations",
      "families",
      "security-heading",
      "pricing-heading",
      "faq-heading",
      "creator-intro-heading"
    ];
    const mountedAt = Date.now();
    let lastId = "";
    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() - mountedAt < 550) return;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.target.id !== lastId) {
            lastId = entry.target.id;
            playCue("section");
          }
        }
      },
      { threshold: 0.4 }
    );
    const timer = window.setTimeout(() => {
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [playCue, scrollSoundEnabled]);

  return (
    <PublicLayout>
      {/* Section 1 — Editorial Hero (3 clean layers + wide authentic Academic Register sheet) */}
      <section
        aria-labelledby="hero-heading"
        className="relative overflow-x-clip pt-12 pb-16 sm:pt-18 sm:pb-22"
      >
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 hero-enter">
            <h1
              id="hero-heading"
              className="font-display text-[clamp(2.8rem,5.8vw,4.6rem)] font-medium leading-[1.02] tracking-[-0.032em] text-text max-w-[12ch]"
            >
              Education, <em className="italic font-normal text-accent-text">connected.</em>
            </h1>

            <p className="mt-5 text-[1.06rem] sm:text-[1.12rem] text-text-muted leading-[1.65] max-w-[44ch]">
              {SITE_CONFIG.tagline} Calm academic operations for schools and colleges—bringing
              registers, timetables, assessments, and family updates into one access-controlled ledger.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/demo" className={buttonClasses("primary", "lg")}>
                Explore live demo
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link to="/register?mode=sample" className={buttonClasses("outline", "lg")}>
                Get started
              </Link>
            </div>

            <p className="mt-5 text-[0.84rem] text-text-subtle">
              Interactive demo runs in your browser with fictional data.{" "}
              <Link
                to="/contact?category=onboarding"
                className="text-accent-text underline underline-offset-4 hover:text-text"
              >
                Request institutional access
              </Link>
            </p>
          </div>

          {/* Authentic flat Academic Register artifact — real table proportions, zero nested boxes */}
          <div className="lg:col-span-6 hero-enter">
            <div className="hero-parallax-sheet rounded-[var(--radius-lg)] border border-border bg-surface shadow-[var(--shadow-lg)] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-border bg-surface-alt/55 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono text-[0.73rem] uppercase tracking-[0.08em] text-accent-text font-medium">
                    Register · Term III
                  </span>
                  <span className="text-[0.8rem] text-text-subtle truncate hidden sm:inline">
                    2026–2027 · Period 1
                  </span>
                </div>
                <span className="font-mono text-[0.72rem] text-text-subtle">Fictional sample</span>
              </div>

              <div className="table-scroll">
                <table className="w-full border-collapse text-left text-[0.84rem]">
                  <caption className="visually-hidden">Sample attendance register preview</caption>
                  <thead>
                    <tr className="border-b border-border-subtle text-[0.72rem] font-mono uppercase tracking-[0.06em] text-text-subtle">
                      <th scope="col" className="py-2.5 pl-5 pr-3 font-medium">Roll</th>
                      <th scope="col" className="py-2.5 px-3 font-medium">Student</th>
                      <th scope="col" className="py-2.5 px-3 font-medium hidden sm:table-cell">Cohort</th>
                      <th scope="col" className="py-2.5 px-3 font-medium">Status</th>
                      <th scope="col" className="py-2.5 pl-3 pr-5 text-right font-medium">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {HERO_REGISTER_SAMPLE.map((row) => (
                      <tr key={row.roll} className="hover:bg-surface-alt/35 transition-colors">
                        <td className="py-2.5 pl-5 pr-3 font-mono text-[0.76rem] text-text-muted tabular-nums whitespace-nowrap">
                          {row.roll}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-text whitespace-nowrap">
                          {row.name}
                        </td>
                        <td className="py-2.5 px-3 text-text-muted hidden sm:table-cell whitespace-nowrap">
                          {row.cohort}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[0.8rem] text-text">
                            <span
                              aria-hidden="true"
                              className={
                                row.status === "Present"
                                  ? "w-1.5 h-1.5 rounded-full bg-success"
                                  : row.status === "Late"
                                    ? "w-1.5 h-1.5 rounded-full bg-warning"
                                    : "w-1.5 h-1.5 rounded-full bg-info"
                              }
                            />
                            {row.status}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 pr-5 text-right font-mono text-[0.78rem] text-text-muted tabular-nums whitespace-nowrap">
                          {row.pct}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-5 py-3 border-t border-border-subtle bg-bg/60 flex flex-wrap items-center justify-between gap-2 text-[0.78rem] text-text-subtle">
                <span>School sections &amp; college lab batches</span>
                <span className="font-mono tabular-nums text-accent-text">Draft → Verified → Published</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sections 2–5 — Lazy-loaded storytelling bands */}
      <Suspense fallback={<div className="min-h-[1400px]" aria-hidden="true" />}>
        <LazyBelowFoldSections />
      </Suspense>

      {/* Section 6 — Security & Privacy (Hairline matrix using gap-px, clean at every breakpoint) */}
      <section aria-labelledby="security-heading" className="py-16 sm:py-22 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-[54ch]">
              <p className="font-mono text-[0.76rem] uppercase tracking-[0.12em] text-secondary-text m-0">
                Trust architecture
              </p>
              <h2
                id="security-heading"
                className="mt-3 font-display text-[clamp(1.9rem,3.4vw,2.65rem)] font-medium leading-[1.1] tracking-[-0.025em]"
              >
                Security and privacy at the foundation
              </h2>
              <p className="mt-3 text-[0.98rem] text-text-muted leading-[1.65]">
                Academic records belong to institutions, students, and authorized guardians. Core
                protections are included in every tier—never gated behind upgrades.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link to="/security" className={buttonClasses("outline", "sm")}>
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Security overview
              </Link>
              <Link to="/privacy" className={buttonClasses("ghost", "sm")}>
                Privacy policy
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-border-subtle border-y border-border">
            {SECURITY_PILLARS.map((pillar) => (
              <div key={pillar.title} className="bg-bg py-7 px-0 sm:px-6 first:sm:pl-0 lg:last:pr-0">
                <span className="font-mono text-[0.74rem] text-accent-text tabular-nums">{pillar.index}</span>
                <h3 className="mt-2.5 font-display text-[1.2rem] font-medium text-text tracking-[-0.015em]">
                  {pillar.title}
                </h3>
                <p className="mt-2 text-[0.88rem] text-text-muted leading-[1.65] m-0">
                  {pillar.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7 — Horizontal Comparison Ledger Pricing (zero 3-card cliché) */}
      <section aria-labelledby="pricing-heading" className="py-16 sm:py-22 bg-surface-alt/35 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-[52ch]">
              <p className="font-mono text-[0.76rem] uppercase tracking-[0.12em] text-secondary-text m-0">
                Plans
              </p>
              <h2
                id="pricing-heading"
                className="mt-3 font-display text-[clamp(1.9rem,3.4vw,2.65rem)] font-medium leading-[1.1] tracking-[-0.025em]"
              >
                Clear plans without gated security
              </h2>
              <p className="mt-3 text-[0.98rem] text-text-muted leading-[1.65]">
                Explore freely today. Institutional and enterprise tiers scale capacity and
                onboarding—never authentication, MFA, or privacy controls.
              </p>
            </div>
            <Link to="/pricing" className={buttonClasses("outline", "sm")}>
              Full comparison
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile stacked hairline ledger (zero sideways clipping at 320–430px) */}
          <div className="md:hidden border-t border-b border-border divide-y divide-border-subtle">
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={
                  plan.highlighted
                    ? "bg-[var(--surface-inverted)] text-[var(--text-inverted)] p-5 space-y-3"
                    : "py-5 space-y-3"
                }
              >
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <h3
                      className={`font-display text-[1.35rem] font-medium m-0 ${
                        plan.highlighted ? "text-[var(--text-inverted)]" : "text-text"
                      }`}
                    >
                      {plan.name}
                    </h3>
                    <p
                      className={`font-mono text-[0.72rem] uppercase tracking-[0.06em] mt-0.5 m-0 ${
                        plan.highlighted ? "text-[var(--palette-sand)]" : "text-text-subtle"
                      }`}
                    >
                      {plan.availability}
                    </p>
                  </div>
                  <p
                    className={`font-display text-[1.2rem] tabular-nums m-0 ${
                      plan.highlighted ? "text-[var(--palette-sand)]" : "text-accent-text"
                    }`}
                  >
                    {plan.priceLabel}
                  </p>
                </div>
                <p
                  className={`text-[0.875rem] leading-relaxed m-0 ${
                    plan.highlighted ? "text-[var(--text-inverted-muted)]" : "text-text-muted"
                  }`}
                >
                  {plan.description}
                </p>
                <Link
                  to={plan.ctaHref}
                  className={
                    plan.highlighted
                      ? "inline-flex items-center gap-1.5 text-[0.88rem] font-medium text-[var(--palette-sand)] hover:text-white underline underline-offset-4"
                      : "inline-flex items-center gap-1.5 text-[0.88rem] font-medium text-accent-text hover:text-text underline underline-offset-4"
                  }
                >
                  {plan.ctaLabel}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>

          <div className="hidden md:block table-scroll border-t border-b border-border">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <caption className="visually-hidden">Plan comparison overview</caption>
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="py-5 pr-4 w-[32%] align-bottom text-[0.82rem] font-mono uppercase tracking-[0.08em] text-text-subtle">
                    Capability
                  </th>
                  {PRICING_PLANS.map((plan) => (
                    <th
                      key={plan.id}
                      scope="col"
                      className={`py-5 px-5 align-top ${
                        plan.highlighted ? "bg-[var(--surface-inverted)] text-[var(--text-inverted)]" : ""
                      }`}
                    >
                      <span
                        className={`block font-display text-[1.35rem] font-medium ${
                          plan.highlighted ? "text-[var(--text-inverted)]" : "text-text"
                        }`}
                      >
                        {plan.name}
                      </span>
                      <span
                        className={`block mt-1 font-display text-[1.15rem] tabular-nums ${
                          plan.highlighted ? "text-[var(--palette-sand)]" : "text-accent-text"
                        }`}
                      >
                        {plan.priceLabel}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-[0.9rem]">
                {PRICING_LEDGER_ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="py-3.5 pr-4 font-medium text-text">
                      {row.label}
                    </th>
                    <td className="py-3.5 px-5 text-text-muted">{row.starter}</td>
                    <td className="py-3.5 px-5 bg-[var(--surface-inverted)] text-[var(--text-inverted)]/92 font-medium">
                      {row.institution}
                    </td>
                    <td className="py-3.5 px-5 text-text-muted">{row.enterprise}</td>
                  </tr>
                ))}
                <tr>
                  <td className="py-4 pr-4" />
                  {PRICING_PLANS.map((plan) => (
                    <td
                      key={plan.id}
                      className={`py-4 px-5 ${plan.highlighted ? "bg-[var(--surface-inverted)]" : ""}`}
                    >
                      <Link
                        to={plan.ctaHref}
                        className={
                          plan.highlighted
                            ? "inline-flex items-center gap-1.5 text-[0.88rem] font-medium text-[var(--palette-sand)] hover:text-white underline underline-offset-4"
                            : "inline-flex items-center gap-1.5 text-[0.88rem] font-medium text-accent-text hover:text-text underline underline-offset-4"
                        }
                      >
                        {plan.ctaLabel}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3.5 text-[0.8rem] text-text-subtle">
            Proposed commercial tiers are informational only—no billing or checkout is active on this deployment.
          </p>
        </div>
      </section>

      {/* Section 8 — Flush editorial FAQ accordion */}
      <section aria-labelledby="faq-heading" className="py-16 sm:py-22 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-10 lg:gap-14">
          <div className="lg:col-span-4">
            <p className="font-mono text-[0.76rem] uppercase tracking-[0.12em] text-secondary-text m-0">
              Questions
            </p>
            <h2
              id="faq-heading"
              className="mt-3 font-display text-[clamp(1.85rem,3.2vw,2.45rem)] font-medium leading-[1.1] tracking-[-0.025em]"
            >
              Frequently asked
            </h2>
            <p className="mt-3 text-[0.94rem] text-text-muted leading-relaxed">
              Questions on school or college rollout, privacy, or access control? Reach out directly.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/help" className={buttonClasses("outline", "sm")}>
                Help center
              </Link>
              <Link to="/contact" className={buttonClasses("ghost", "sm")}>
                Contact
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 divide-y divide-border border-y border-border">
            {FAQ_ITEMS.map((item) => (
              <details key={item.question} className="faq-item py-4.5">
                <summary className="flex items-center justify-between gap-4 cursor-pointer text-[1rem] font-medium text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-[var(--radius-sm)]">
                  <span>{item.question}</span>
                  <ChevronDown
                    className="faq-chevron w-4 h-4 text-text-muted shrink-0 transition-transform duration-[var(--duration-base)]"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 text-[0.92rem] text-text-muted leading-[1.7] max-w-[64ch] m-0">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Section 9 — Quiet editorial creator colophon */}
      <section aria-labelledby="creator-intro-heading" className="py-12 sm:py-16">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="max-w-[56ch]">
            <p className="font-mono text-[0.74rem] uppercase tracking-[0.12em] text-text-subtle m-0">
              Colophon
            </p>
            <h2 id="creator-intro-heading" className="mt-1.5 font-display text-[1.45rem] font-medium text-text">
              Designed and engineered by {SITE_CONFIG.creator.name}
            </h2>
            <p className="mt-1.5 text-[0.92rem] text-text-muted leading-relaxed m-0">
              {SITE_CONFIG.creator.summary}
            </p>
          </div>
          <Link to="/developer" className={buttonClasses("outline", "sm", "shrink-0")}>
            About the creator
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Section 10 — Full-bleed inverted Forest Green call to action */}
      <section className="py-16 sm:py-22 bg-[var(--surface-inverted)] text-[var(--text-inverted)]">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-[54ch]">
            <h2 className="font-display text-[clamp(2rem,3.6vw,2.85rem)] font-medium leading-[1.08] tracking-[-0.025em] text-[var(--text-inverted)]">
              Walk through all six workspaces in minutes
            </h2>
            <p className="mt-3.5 text-[1rem] text-[var(--text-inverted-muted)] leading-[1.65]">
              Switch between school and college scenarios, update a live attendance register, and
              inspect scoped views right inside your browser.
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
              to="/contact"
              className="min-h-[48px] px-5 inline-flex items-center justify-center rounded-[var(--radius-md)] border border-white/30 text-[var(--text-inverted)] font-medium text-[0.95rem] hover:bg-white/10 no-underline transition-colors"
            >
              Contact &amp; support
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
