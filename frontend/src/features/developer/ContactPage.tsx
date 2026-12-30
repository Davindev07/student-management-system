import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, Copy, ExternalLink, Mail } from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Field, Select, Textarea } from "../../components/ui/FormControls";
import { buildMailtoHref, CONTACT_CATEGORIES, SITE_CONFIG } from "../../config/siteConfig";
import { usePreferences } from "../../context/PreferencesContext";
import { cn } from "../../lib/utils";

export function ContactPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { playCue } = usePreferences();

  const initialCat = searchParams.get("category") || "general";
  const activeCategory = useMemo(
    () => CONTACT_CATEGORIES.find((c) => c.id === initialCat) ?? CONTACT_CATEGORIES[0],
    [initialCat]
  );

  const [message, setMessage] = useState("");
  const [expected, setExpected] = useState("");
  const [actual, setActual] = useState("");
  const [steps, setSteps] = useState("");
  const [institutionType, setInstitutionType] = useState("");
  const [copiedKey, setCopiedKey] = useState<"email" | "draft" | null>(null);

  const draftBody = useMemo(() => {
    const parts: string[] = [];
    if (institutionType) parts.push(`Institution type: ${institutionType}`);
    if (activeCategory.isBugReport) {
      if (message.trim()) parts.push(`Issue description:\n${message.trim()}`);
      if (expected.trim()) parts.push(`Expected behavior:\n${expected.trim()}`);
      if (actual.trim()) parts.push(`Actual behavior:\n${actual.trim()}`);
      if (steps.trim()) parts.push(`Reproduction steps:\n${steps.trim()}`);
    } else if (message.trim()) {
      parts.push(message.trim());
    }
    return parts.join("\n\n");
  }, [activeCategory.isBugReport, actual, expected, institutionType, message, steps]);

  const mailtoHref = buildMailtoHref(activeCategory.subject, draftBody);

  const copyText = async (value: string, key: "email" | "draft") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      playCue("copy");
      window.setTimeout(() => setCopiedKey(null), 2400);
    } catch {
      setCopiedKey(null);
    }
  };

  const selectCategory = (id: string) => {
    if (id !== activeCategory.id) playCue("toggle");
    const next = new URLSearchParams(searchParams);
    next.set("category", id);
    setSearchParams(next, { replace: true });
  };

  return (
    <PublicLayout>
      <section className="py-12 sm:py-18">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="max-w-[58ch] mb-10 pb-8 border-b border-border">
            <h1 className="font-display text-[clamp(2.2rem,4.4vw,3.3rem)] font-medium leading-[1.06] tracking-[-0.03em] m-0">
              Contact &amp; support
            </h1>
            <p className="mt-3.5 text-[1rem] text-text-muted leading-[1.65] m-0">
              Prepare a structured draft for{" "}
              <span className="font-mono text-[0.9rem] text-text">{SITE_CONFIG.supportEmail}</span>.
              Drafts remain strictly inside your browser until sent through your own email client.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Compact hairline category menu — zero boxed cards */}
            <aside className="lg:col-span-4 space-y-6" aria-label="Contact categories">
              {(["enquiries", "support", "trust"] as const).map((group) => {
                const heading =
                  group === "enquiries"
                    ? "Institutional & general"
                    : group === "support"
                      ? "Support & feedback"
                      : "Privacy & security";
                const items = CONTACT_CATEGORIES.filter((c) => c.group === group);
                return (
                  <div key={group}>
                    <h2 className="font-mono text-[0.72rem] uppercase tracking-[0.07em] text-text-subtle m-0 mb-2">
                      {heading}
                    </h2>
                    <div className="border-t border-border-subtle divide-y divide-border-subtle">
                      {items.map((cat) => {
                        const selected = cat.id === activeCategory.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => selectCategory(cat.id)}
                            aria-pressed={selected}
                            className={cn(
                              "w-full text-left py-2.5 pl-3 pr-2 border-l-2 bg-transparent cursor-pointer transition-colors",
                              selected
                                ? "border-accent text-text bg-accent-soft/45"
                                : "border-transparent text-text-muted hover:text-text hover:bg-surface-alt/40"
                            )}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[0.9rem] font-medium">{cat.label}</span>
                              {cat.isSecurityReport && (
                                <span className="font-mono text-[0.68rem] uppercase text-warning">
                                  Private
                                </span>
                              )}
                            </div>
                            <p className="text-[0.78rem] text-text-subtle mt-0.5 m-0">{cat.summary}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </aside>

            {/* Open editorial mailto composer */}
            <div className="lg:col-span-8 lg:pl-10 lg:border-l border-border-subtle space-y-6">
              <div className="pb-4 border-b border-border-subtle">
                <p className="font-mono text-[0.74rem] text-accent-text m-0">{activeCategory.subject}</p>
                <h2 className="font-display text-[1.75rem] font-medium text-text mt-1 m-0">
                  {activeCategory.label}
                </h2>
                <p className="text-[0.92rem] text-text-muted mt-1.5 m-0">{activeCategory.guidance}</p>
              </div>

              <div
                className={cn(
                  "border-l-2 pl-4 py-1 text-[0.875rem] leading-relaxed",
                  activeCategory.isSecurityReport
                    ? "border-warning text-text"
                    : "border-bronze text-text-muted"
                )}
              >
                {activeCategory.isSecurityReport ? (
                  <>
                    <strong className="font-semibold text-text">Responsible disclosure: </strong>
                    Test only against isolated environments you own. Never probe live production
                    accounts or share vulnerability details publicly.
                  </>
                ) : (
                  "Do not include passwords, MFA secrets, recovery codes, session tokens, or real student records."
                )}
              </div>

              {(activeCategory.id === "onboarding" ||
                activeCategory.id === "pricing" ||
                activeCategory.id === "enterprise") && (
                <Field label="Institution type (optional)" htmlFor="contact-inst-type">
                  <Select
                    id="contact-inst-type"
                    value={institutionType}
                    onChange={(e) => setInstitutionType(e.target.value)}
                  >
                    <option value="">Select type...</option>
                    <option value="School">School</option>
                    <option value="College / University">College / University</option>
                    <option value="Multi-campus trust / group">Multi-campus trust / group</option>
                    <option value="Evaluating / other">Evaluating / other</option>
                  </Select>
                </Field>
              )}

              <Field
                label={activeCategory.isBugReport ? "Issue description" : "Your message"}
                htmlFor="contact-message"
                hint="Stays in your browser until you open your email client."
              >
                <Textarea
                  id="contact-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    activeCategory.isBugReport
                      ? "Briefly describe what happened (using fictional examples only)..."
                      : "Write your enquiry here..."
                  }
                />
              </Field>

              {activeCategory.isBugReport && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Expected behavior" htmlFor="bug-expected">
                    <Textarea
                      id="bug-expected"
                      rows={2}
                      value={expected}
                      onChange={(e) => setExpected(e.target.value)}
                    />
                  </Field>
                  <Field label="Actual behavior" htmlFor="bug-actual">
                    <Textarea
                      id="bug-actual"
                      rows={2}
                      value={actual}
                      onChange={(e) => setActual(e.target.value)}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Reproduction steps" htmlFor="bug-steps">
                      <Textarea
                        id="bug-steps"
                        rows={2}
                        value={steps}
                        onChange={(e) => setSteps(e.target.value)}
                        placeholder="1. Open... 2. Click... 3. Observe..."
                      />
                    </Field>
                  </div>
                </div>
              )}

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <a href={mailtoHref} onClick={() => playCue("confirm")} className={buttonClasses("primary", "md")}>
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  Open email draft
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => void copyText(SITE_CONFIG.supportEmail, "email")}
                >
                  {copiedKey === "email" ? (
                    <Check className="w-4 h-4 text-success" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                  {copiedKey === "email" ? "Email copied" : "Copy email"}
                </Button>
                {draftBody && (
                  <Button
                    variant="ghost"
                    size="md"
                    onClick={() => void copyText(`${activeCategory.subject}\n\n${draftBody}`, "draft")}
                  >
                    {copiedKey === "draft" ? "Draft copied" : "Copy draft text"}
                  </Button>
                )}
              </div>

              <div className="pt-5 border-t border-border-subtle flex flex-wrap gap-x-5 gap-y-2 text-[0.84rem]">
                <Link to="/help" className="text-accent-text hover:underline no-underline">
                  Help center
                </Link>
                <Link to="/privacy" className="text-accent-text hover:underline no-underline">
                  Privacy policy
                </Link>
                <Link to="/developer" className="text-accent-text hover:underline no-underline">
                  Creator page
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
