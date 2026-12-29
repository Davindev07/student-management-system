import { lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronDown,
  GraduationCap,
  Mail,
  Shield,
  ShieldCheck,
  Users
} from "lucide-react";
import { buttonClasses } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/Surface";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { FAQ_ITEMS, PRICING_PLANS, SITE_CONFIG } from "../../config/siteConfig";

// Defer below-the-fold sections & Motion runtime so the hero paints with near-zero TBT
const LazyMotionSections = lazy(async () => {
  const [motionMod, eco, work, ops, fam] = await Promise.all([
    import("motion/react"),
    import("./EcosystemSection"),
    import("./WorkspacesSection"),
    import("./OperationsSection"),
    import("./FamiliesSection")
  ]);
  const { MotionConfig } = motionMod;
  const { EcosystemSection } = eco;
  const { WorkspacesSection } = work;
  const { OperationsSection } = ops;
  const { FamiliesSection } = fam;

  return {
    default: function BelowFoldSections() {
      return (
        <MotionConfig reducedMotion="user">
          <EcosystemSection />
          <WorkspacesSection />
          <OperationsSection />
          <FamiliesSection />
        </MotionConfig>
      );
    }
  };
});

const SECURITY_PILLARS = [
  {
    title: "Defense-in-depth sessions",
    detail: "Opaque HttpOnly, Secure, SameSite=Lax sessions paired with CSRF and Origin validation."
  },
  {
    title: "Encrypted TOTP MFA",
    detail: "Authenticator secrets encrypted at rest with AES-256-GCM, local QR rendering, and atomic replay guards."
  },
  {
    title: "Consent-gated records",
    detail: "Deny-by-default six-role RBAC, explicit guardian links, and adult-student consent enforcement."
  },
  {
    title: "Zero tracking by design",
    detail: "No advertising cookies, no behavioral analytics scripts, and strict Cache-Control: no-store on APIs."
  }
];

export function LandingPage() {
  return (
    <PublicLayout>
      {/* Section 1 — Editorial Hero (zero-JS entrance & CSS Scroll-Driven parallax) */}
      <section
        aria-labelledby="hero-heading"
        className="relative overflow-x-clip py-14 sm:py-22 lg:py-26"
      >
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-7 hero-enter">
            <h1
              id="hero-heading"
              className="font-display text-[clamp(2.85rem,6vw,4.75rem)] font-medium leading-[1.03] tracking-[-0.032em] text-text max-w-[14ch]"
            >
              {SITE_CONFIG.headline}
            </h1>

            <p className="mt-5 font-display text-[clamp(1.2rem,2.1vw,1.5rem)] text-text-muted leading-[1.35] max-w-[38ch]">
              {SITE_CONFIG.tagline}
            </p>

            <p className="mt-4 text-[1rem] sm:text-[1.06rem] text-text-muted leading-[1.68] max-w-[54ch]">
              An academic operations platform built for both schools and colleges—bringing student
              records, attendance, timetables, coursework, marks approvals, and guardian updates into
              one calm, access-controlled workspace.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/demo" className={buttonClasses("primary", "lg")}>
                Explore interactive demo
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link to="/login" className={buttonClasses("outline", "lg")}>
                Sign in
              </Link>
              <Link
                to="/contact?category=onboarding"
                className="text-[0.92rem] font-medium text-accent-text hover:underline no-underline px-2 py-2"
              >
                Request institutional access
              </Link>
            </div>

            <p className="mt-6 text-[0.84rem] text-text-subtle flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-accent-text shrink-0" aria-hidden="true" />
                {SITE_CONFIG.productName}
              </span>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span>Public demo runs locally with fictional data</span>
            </p>
          </div>

          {/* Original tactile academic artifact composition */}
          <div className="lg:col-span-5 relative pt-2 lg:pt-0">
            <div className="hero-parallax-sheet rounded-[var(--radius-xl)] border border-border bg-surface p-5 sm:p-6 shadow-[var(--shadow-lg)]">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-border-subtle">
                <div>
                  <p className="text-[0.82rem] text-text-muted">Academic workspace snapshot</p>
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
                  { code: "FAM-014", label: "Linked guardian digest", role: "Consent-gated access" }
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
                  <Users className="w-3.5 h-3.5 text-secondary-text" aria-hidden="true" />6 role workspaces
                </span>
              </div>
            </div>

            <div
              aria-hidden="true"
              className="hero-parallax-note hidden sm:flex items-center gap-3 mt-4 ml-auto max-w-[290px] rounded-[var(--radius-lg)] border border-border bg-surface-alt px-4 py-3 shadow-[var(--shadow-md)]"
            >
              <span className="w-8 h-8 rounded-[var(--radius-sm)] bg-secondary-soft text-secondary-text inline-flex items-center justify-center shrink-0">
                <BookOpenCheck className="w-4 h-4" />
              </span>
              <div className="text-[0.8rem] leading-snug">
                <p className="font-medium text-text">Approvals built in</p>
                <p className="text-text-muted">Drafts never leak to families</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sections 2–5 — Lazy-loaded storytelling bands + MotionConfig */}
      <Suspense fallback={<div className="min-h-[1600px]" aria-hidden="true" />}>
        <LazyMotionSections />
      </Suspense>

      {/* Section 6 — Security & Privacy */}
      <section aria-labelledby="security-heading" className="py-20 sm:py-24 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-[56ch]">
              <h2
                id="security-heading"
                className="font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-medium leading-[1.1] tracking-[-0.025em]"
              >
                Security and privacy at the foundation
              </h2>
              <p className="mt-3.5 text-[1rem] text-text-muted leading-[1.65]">
                Academic records belong to institutions, students, and authorized guardians—not
                advertisers or unrestricted endpoints. Fundamental protections are included in every plan.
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

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 border-t border-b border-border divide-y sm:divide-y-0 sm:gap-x-8 lg:divide-x lg:gap-x-0 lg:divide-border-subtle">
            {SECURITY_PILLARS.map((pillar) => (
              <div
                key={pillar.title}
                className="scroll-reveal-card py-6 sm:py-7 lg:px-6 lg:first:pl-0 lg:last:pr-0"
              >
                <h3 className="font-display text-[1.18rem] font-medium text-text tracking-[-0.015em]">{pillar.title}</h3>
                <p className="mt-2.5 text-[0.9rem] text-text-muted leading-[1.65] m-0">
                  {pillar.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7 — Pricing Snapshot */}
      <section aria-labelledby="pricing-heading" className="py-20 sm:py-24 bg-surface-alt/40 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-[54ch]">
              <h2
                id="pricing-heading"
                className="font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-medium leading-[1.1] tracking-[-0.025em]"
              >
                Clear plans without gated security
              </h2>
              <p className="mt-3 text-[1rem] text-text-muted leading-[1.65]">
                Start free to explore workflows. Proposed institutional and enterprise plans scale
                capacity and onboarding—never core authentication, MFA, or privacy.
              </p>
            </div>
            <Link to="/pricing" className={buttonClasses("outline", "sm")}>
              Compare plans
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-[var(--radius-xl)] border p-6 flex flex-col justify-between ${
                  plan.highlighted
                    ? "border-accent bg-surface shadow-[var(--shadow-md)]"
                    : "border-border bg-surface"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-[1.4rem] font-medium text-text">{plan.name}</h3>
                    <StatusBadge tone={plan.availability === "Available" ? "success" : "info"}>
                      {plan.availability}
                    </StatusBadge>
                  </div>
                  <p className="mt-3 font-display text-[1.75rem] font-medium text-text tracking-[-0.02em]">
                    {plan.priceLabel}
                  </p>
                  <p className="text-[0.82rem] text-text-subtle">{plan.billingNote}</p>
                  <p className="mt-3 text-[0.9rem] text-text-muted leading-relaxed">
                    {plan.description}
                  </p>
                  <ul className="mt-5 space-y-2 list-none p-0 m-0 text-[0.875rem] text-text">
                    {plan.features.slice(0, 4).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-6 pt-4 border-t border-border-subtle">
                  <Link
                    to={plan.ctaHref}
                    className={buttonClasses(plan.highlighted ? "primary" : "outline", "sm", "w-full")}
                  >
                    {plan.ctaLabel}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 8 — FAQ */}
      <section aria-labelledby="faq-heading" className="py-20 sm:py-24 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <h2
              id="faq-heading"
              className="font-display text-[clamp(1.9rem,3.4vw,2.5rem)] font-medium leading-[1.1] tracking-[-0.025em]"
            >
              Frequently asked questions
            </h2>
            <p className="mt-3 text-[0.95rem] text-text-muted leading-relaxed">
              Still wondering about school/college setup or onboarding? Reach out directly.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/help" className={buttonClasses("outline", "sm")}>
                Help center
              </Link>
              <Link to="/contact" className={buttonClasses("ghost", "sm")}>
                <Mail className="w-4 h-4" aria-hidden="true" />
                Contact
              </Link>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-3">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.question}
                className="faq-item rounded-[var(--radius-lg)] border border-border bg-surface px-5 py-4"
              >
                <summary className="flex items-center justify-between gap-4 cursor-pointer text-[0.98rem] font-medium text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus rounded-[var(--radius-sm)]">
                  <span>{item.question}</span>
                  <ChevronDown
                    className="faq-chevron w-4 h-4 text-text-muted shrink-0 transition-transform duration-[var(--duration-base)]"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 text-[0.92rem] text-text-muted leading-relaxed m-0">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Section 9 — Brief Creator Introduction */}
      <section aria-labelledby="creator-intro-heading" className="py-16 sm:py-20 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-[58ch]">
            <div
              aria-hidden="true"
              className="w-12 h-12 rounded-[var(--radius-md)] border border-border bg-surface-alt font-display text-[1.15rem] font-medium text-accent-text flex items-center justify-center shrink-0"
            >
              {SITE_CONFIG.creator.monogram}
            </div>
            <div>
              <h2 id="creator-intro-heading" className="font-display text-[1.35rem] font-medium text-text">
                Built independently by {SITE_CONFIG.creator.name}
              </h2>
              <p className="mt-1.5 text-[0.92rem] text-text-muted leading-relaxed">
                {SITE_CONFIG.creator.summary}
              </p>
            </div>
          </div>
          <Link to="/developer" className={buttonClasses("outline", "sm", "shrink-0")}>
            Meet the creator
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* Section 10 — Final Call to Action */}
      <section className="py-18 sm:py-24 bg-bg">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="rounded-[var(--radius-xl)] bg-[var(--surface-inverted)] text-[var(--text-inverted)] px-6 py-12 sm:px-12 sm:py-16 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-[54ch]">
              <h2 className="font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-medium leading-[1.08] tracking-[-0.025em] text-[var(--text-inverted)]">
                Walk through all six workspaces in minutes
              </h2>
              <p className="mt-3.5 text-[1rem] text-[var(--text-inverted-muted)] leading-[1.65]">
                Switch between school and college scenarios, test attendance registers, and preview
                role-scoped reports safely inside your browser.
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
        </div>
      </section>
    </PublicLayout>
  );
}
