import { Link } from "react-router-dom";
import { ArrowRight, Check, Info, ShieldCheck } from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { buttonClasses } from "../../components/ui/Button";
import { StatusBadge } from "../../components/ui/Surface";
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
      <section className="py-14 sm:py-20 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="max-w-[60ch] mb-12">
            <h1 className="font-display text-[clamp(2.25rem,4.5vw,3.5rem)] font-medium leading-[1.06] tracking-[-0.03em]">
              Pricing &amp; proposed institutional plans
            </h1>
            <p className="mt-4 text-[1.02rem] text-text-muted leading-[1.68]">
              Explore Scholia free using our interactive demo or a lean starter setup. Institutional
              and enterprise offerings are currently proposed and tailored directly—no checkout,
              hidden fees, or paywalled security controls.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-[var(--radius-xl)] border p-6 sm:p-7 flex flex-col justify-between ${
                  plan.highlighted
                    ? "border-accent bg-surface shadow-[var(--shadow-md)]"
                    : "border-border bg-surface"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-[1.5rem] font-medium text-text">{plan.name}</h2>
                    <StatusBadge tone={plan.availability === "Available" ? "success" : "info"}>
                      {plan.availability}
                    </StatusBadge>
                  </div>
                  <p className="mt-3 font-display text-[1.95rem] font-medium text-text tracking-[-0.02em]">
                    {plan.priceLabel}
                  </p>
                  <p className="text-[0.84rem] text-text-subtle">{plan.billingNote}</p>
                  <p className="mt-4 text-[0.92rem] text-text-muted leading-relaxed">
                    {plan.description}
                  </p>
                  <ul className="mt-5 space-y-2.5 list-none p-0 m-0 text-[0.88rem] text-text">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-7 pt-5 border-t border-border-subtle">
                  <Link
                    to={plan.ctaHref}
                    className={buttonClasses(plan.highlighted ? "primary" : "outline", "md", "w-full")}
                  >
                    {plan.ctaLabel}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-[var(--radius-lg)] border border-border bg-surface-alt/55 p-5 flex items-start gap-3 text-[0.88rem] text-text-muted">
            <ShieldCheck className="w-5 h-5 text-accent-text shrink-0 mt-0.5" aria-hidden="true" />
            <p className="m-0">
              <strong className="text-text font-medium">Security is never paywalled.</strong>{" "}
              Multi-factor authentication, role-based access control, CSRF protection, privacy
              controls, audit logging, and accessible design are included at every tier.
            </p>
          </div>
        </div>
      </section>

      {/* Capability Comparison Table */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <h2 className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-medium mb-6">
            Capability comparison
          </h2>
          <div className="rounded-[var(--radius-xl)] border border-border bg-surface overflow-hidden">
            <div className="table-scroll">
              <table className="w-full border-collapse text-left">
                <caption className="visually-hidden">Comparison of Starter, Institution, and Enterprise plans</caption>
                <thead className="bg-surface-alt/70 border-b border-border-subtle">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 text-[0.82rem] font-semibold text-text-muted">Capability</th>
                    <th scope="col" className="px-5 py-3.5 text-[0.82rem] font-semibold text-text-muted">Starter</th>
                    <th scope="col" className="px-5 py-3.5 text-[0.82rem] font-semibold text-text-muted">Institution</th>
                    <th scope="col" className="px-5 py-3.5 text-[0.82rem] font-semibold text-text-muted">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle text-[0.9rem]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.capability}>
                      <td className="px-5 py-3.5 text-text font-medium">{row.capability}</td>
                      <td className="px-5 py-3.5 text-text-muted">{row.starter}</td>
                      <td className="px-5 py-3.5 text-text-muted">{row.institution}</td>
                      <td className="px-5 py-3.5 text-text-muted">{row.enterprise}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6 rounded-[var(--radius-lg)] border border-border-subtle bg-bg p-4 flex items-start gap-2.5 text-[0.84rem] text-text-subtle">
            <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="m-0">
              Pricing tiers shown here describe proposed commercial positioning—no billing or
              subscription processing is active on this deployment. For tailored requirements,{" "}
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
