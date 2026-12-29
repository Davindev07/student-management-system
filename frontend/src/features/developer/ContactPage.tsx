import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, Check, Copy, ExternalLink, Mail, ShieldAlert } from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Field, Select, Textarea } from "../../components/ui/FormControls";
import { Card, CardContent, StatusBadge } from "../../components/ui/Surface";
import { buildMailtoHref, CONTACT_CATEGORIES, SITE_CONFIG } from "../../config/siteConfig";
import { usePreferences } from "../../context/PreferencesContext";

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
    if (institutionType) {
      parts.push(`Institution type: ${institutionType}`);
    }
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
    const next = new URLSearchParams(searchParams);
    next.set("category", id);
    setSearchParams(next, { replace: true });
  };

  return (
    <PublicLayout>
      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="max-w-[60ch] mb-10">
            <h1 className="font-display text-[clamp(2.25rem,4.5vw,3.4rem)] font-medium leading-[1.06] tracking-[-0.03em]">
              Contact &amp; support center
            </h1>
            <p className="mt-4 text-[1.02rem] text-text-muted leading-[1.68]">
              Choose the category that matches your question to prepare a structured email draft for{" "}
              <span className="font-mono text-[0.92rem] text-text">{SITE_CONFIG.supportEmail}</span>.
              Drafts stay in your browser until you send them through your own email client.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Category Picker */}
            <aside className="lg:col-span-5 space-y-5" aria-label="Contact categories">
              {(["enquiries", "support", "trust"] as const).map((group) => {
                const heading =
                  group === "enquiries"
                    ? "Institutional & general"
                    : group === "support"
                      ? "Support & product feedback"
                      : "Privacy & security";
                const items = CONTACT_CATEGORIES.filter((c) => c.group === group);
                return (
                  <div key={group} className="space-y-2">
                    <h2 className="text-[0.82rem] font-semibold text-text-subtle px-1">{heading}</h2>
                    <div className="space-y-1.5">
                      {items.map((cat) => {
                        const selected = cat.id === activeCategory.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => selectCategory(cat.id)}
                            aria-pressed={selected}
                            className={`w-full text-left rounded-[var(--radius-md)] border px-4 py-3 cursor-pointer transition-colors ${
                              selected
                                ? "border-accent bg-accent-soft/75 text-text"
                                : "border-border bg-surface hover:bg-surface-alt/60 text-text"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[0.92rem] font-medium">{cat.label}</span>
                              {cat.isSecurityReport && <StatusBadge tone="warning">Private</StatusBadge>}
                            </div>
                            <p className="text-[0.8rem] text-text-muted mt-0.5 m-0">{cat.summary}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </aside>

            {/* Local Mailto Composer */}
            <div className="lg:col-span-7">
              <Card>
                <CardContent className="p-6 sm:p-8 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border-subtle">
                    <div>
                      <StatusBadge tone={activeCategory.isSecurityReport ? "warning" : "accent"}>
                        {activeCategory.subject}
                      </StatusBadge>
                      <h2 className="font-display text-[1.6rem] font-medium text-text mt-2">
                        {activeCategory.label}
                      </h2>
                      <p className="text-[0.9rem] text-text-muted mt-1">{activeCategory.guidance}</p>
                    </div>
                  </div>

                  {activeCategory.isSecurityReport ? (
                    <div className="rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft p-4 flex items-start gap-3 text-[0.875rem] text-text">
                      <ShieldAlert className="w-5 h-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <p className="font-semibold m-0">Responsible disclosure guidance</p>
                        <p className="mt-1 m-0 text-text-muted">
                          Test only against isolated environments you own. Never probe live production
                          accounts, expose student data, or share vulnerability details publicly.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-[var(--radius-md)] border border-border-subtle bg-surface-alt/50 p-3.5 flex items-start gap-2.5 text-[0.84rem] text-text-muted">
                      <AlertTriangle className="w-4 h-4 text-bronze-text shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Do not include passwords, MFA secrets, recovery codes, session tokens, or real
                        student records. Nothing is automatically collected or attached.
                      </span>
                    </div>
                  )}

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
                    hint="Optional — stays in your browser until you open your email client."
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

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <a
                      href={mailtoHref}
                      className={buttonClasses("primary", "md")}
                    >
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

                  <p className="text-[0.8125rem] text-text-subtle m-0">
                    Clicking <strong>Open email draft</strong> launches your device&apos;s default email
                    application. Scholia does not run a server-side mail sender and does not claim an
                    email has been sent until you send it yourself.
                  </p>

                  <div className="pt-4 border-t border-border-subtle flex flex-wrap gap-4 text-[0.84rem]">
                    <Link to="/help" className="text-accent-text hover:underline no-underline">
                      Browse help center
                    </Link>
                    <Link to="/privacy" className="text-accent-text hover:underline no-underline">
                      Privacy policy
                    </Link>
                    <Link to="/developer" className="text-accent-text hover:underline no-underline">
                      Creator page
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
