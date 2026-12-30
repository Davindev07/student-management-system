import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { buttonClasses } from "../../components/ui/Button";
import { PRICING_PLANS } from "../../config/siteConfig";

const COMPARISON_ROWS = [
  { capability: "School & college configurable hierarchy", starter: "Included", institution: "Included", enterprise: "Included" },
  { capability: "Six role-specific workspaces", starter: "Included", institution: "Included", enterprise: "Included" },
  { capability: "Attendance, timetables, marks approvals & assignments", starter: "Included", institution: "Included", enterprise: "Included" },
  { capability: "Reports & formula-safe CSV exports", starter: "Essential", institution: "Full suite", enterprise: "Full suite" },
  { capability: "OWASP scrypt, RBAC, CSRF & encrypted TOTP MFA", starter: "Included", institution: "Included", enterprise: "Included" },
  { capability: "Guardian linking & adult-student consent", starter: "Included", institution: "Included", enterprise: "Included" },
  { capability: "Expanded capacity & guided onboarding", starter: "Evaluation", institution: "Tailored", enterprise: "Negotiated" },
  { capability: "Multi-campus planning & custom integrations", starter: "—", institution: "On request", enterprise: "Negotiated" }
];

export function PricingPage() {
  return (
    <PublicLayout>
      <section className="py-12 sm:py-18">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="max-w-[58ch] mb-10">
            <h1 className="font-display text-[clamp(2.2rem,4.4vw,3.3rem)] font-medium leading-[1.06] tracking-[-0.03em] m-0">
              Pricing &amp; proposed institutional plans
            </h1>
            <p className="mt-3.5 text-[1rem] text-text-muted leading-[1.65] m-0">
              Explore Scholia free through the interactive demo. Institutional and enterprise plans
              are proposed for tailored deployment—no checkout, billing, or gated security controls.
            </p>
          </div>

          {/* Unified Comparison Matrix Ledger (replaces duplicate 3-card trio) */}
          <div className="border-t border-b border-border overflow-hidden">
            <div className="table-scroll">
              <table className="w-full border-collapse text-left min-w-[760px]">
                <caption className="visually-hidden">
                  Comparison of Starter, Institution, and Enterprise plans
                </caption>
                <thead>
                  <tr className="border-b border-border align-bottom">
                    <th scope="col" className="py-5 pr-6 w-[34%] text-[0.8rem] font-mono uppercase tracking-[0.06em] text-text-subtle font-normal">
                      Capability
                    </th>
                    {PRICING_PLANS.map((plan) => {
                      const featured = Boolean(plan.highlighted);
                      return (
                        <th
                          key={plan.id}
                          scope="col"
                          className={`p-5 w-[22%] font-normal border-l border-border-subtle ${
                            featured ? "bg-[var(--surface-inverted)] text-[var(--text-inverted)]" : "bg-surface/60 text-text"
                          }`}
                        >
                          <span
                            className={`block font-mono text-[0.7rem] uppercase tracking-[0.06em] ${
                              featured ? "text-[var(--palette-sand)]" : "text-text-subtle"
                            }`}
                          >
                            {plan.availability}
                          </span>
                          <span className="block font-display text-[1.45rem] font-medium mt-1">
                            {plan.name}
                          </span>
                          <span
                            className={`block font-display text-[1.35rem] mt-1 tabular-nums ${
                              featured ? "text-[var(--text-inverted)]" : "text-text"
                            }`}
                          >
                            {plan.priceLabel}
                          </span>
                          <span
                            className={`block text-[0.76rem] mt-0.5 ${
                              featured ? "text-[var(--text-inverted-muted)]" : "text-text-subtle"
                            }`}
                          >
                            {plan.billingNote}
                          </span>
                          <Link
                            to={plan.ctaHref}
                            className={
                              featured
                                ? "mt-4 min-h-[38px] px-3 inline-flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--palette-ivory)] text-[var(--palette-charcoal)] text-[0.8rem] whitespace-nowrap font-medium hover:bg-[var(--palette-parchment)] no-underline transition-colors"
                                : buttonClasses("outline", "sm", "mt-4 w-full")
                            }
                          >
                            {plan.ctaLabel}
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle text-[0.9rem]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.capability}>
                      <th scope="row" className="py-3.5 pr-6 text-text font-medium">
                        {row.capability}
                      </th>
                      <td className="px-5 py-3.5 border-l border-border-subtle text-text-muted">
                        {row.starter}
                      </td>
                      <td className="px-5 py-3.5 border-l border-border-subtle bg-accent-soft/35 text-text font-medium">
                        {row.institution}
                      </td>
                      <td className="px-5 py-3.5 border-l border-border-subtle text-text-muted">
                        {row.enterprise}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-8 grid sm:grid-cols-2 gap-6 text-[0.875rem] text-text-muted">
            <p className="m-0 border-l-2 border-accent pl-4">
              <strong className="text-text font-medium">Security is never paywalled.</strong>{" "}
              MFA, role-based access control, CSRF protection, privacy controls, and audit logging
              are included across every tier.
            </p>
            <p className="m-0 border-l-2 border-border-strong pl-4">
              Pricing tiers represent proposed positioning—no billing or subscription processing is
              active on this deployment. For tailored requirements,{" "}
              <Link to="/contact?category=pricing" className="text-accent-text underline underline-offset-2">
                contact us directly
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
