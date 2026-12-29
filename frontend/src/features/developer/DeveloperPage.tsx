import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Mail,
  ShieldCheck,
  Volume2,
  VolumeX
} from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { buttonClasses, Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { StatusBadge } from "../../components/ui/Surface";
import { buildMailtoHref, SITE_CONFIG } from "../../config/siteConfig";
import { usePreferences } from "../../context/PreferencesContext";

const PRINCIPLES = [
  {
    title: "Calm over clutter",
    body: "Educators spend hours inside operational software. Every table, register, and form should lower cognitive load rather than compete for attention."
  },
  {
    title: "Privacy & access by default",
    body: "Academic records deserve strict server-side boundaries, explicit guardian consent, and zero third-party tracking baked in from day one."
  },
  {
    title: "Honest engineering",
    body: "Document what exists, avoid fabricated metrics or empty promises, and build dependable workflows on sustainable infrastructure."
  },
  {
    title: "Accessibility is foundational",
    body: "Keyboard navigation, readable contrast, clear focus states, and reduced-motion respect belong in every view—never added as an afterthought."
  }
];

const CAPABILITIES = [
  "Full-stack TypeScript web applications (React, Node.js, Express, MongoDB)",
  "Role-based access control, session security, and MFA architecture",
  "Accessible editorial UI systems, light/dark semantic tokens, and responsive layouts",
  "Data modeling for configurable academic hierarchies and reporting pipelines",
  "Automated integration, end-to-end, and accessibility verification workflows"
];

export function DeveloperPage() {
  const { creator } = SITE_CONFIG;
  const { soundEnabled, toggleSoundWithFeedback, playCue, playTestCue } = usePreferences();
  const [copied, setCopied] = useState(false);
  const [contactDialogOpen, setContactDialogOpen] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(creator.email);
      setCopied(true);
      playCue("copy");
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <PublicLayout>
      {/* Editorial Hero */}
      <section className="py-14 sm:py-22 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-text-muted hover:text-text no-underline mb-8"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to {SITE_CONFIG.brandName}
          </Link>

          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-7 hero-enter">
              <p className="text-[0.85rem] font-medium text-secondary-text mb-3">
                {creator.title}
              </p>
              <h1 className="font-display text-[clamp(2.5rem,5.2vw,4.1rem)] font-medium leading-[1.04] tracking-[-0.03em] text-text max-w-[14ch]">
                {creator.headline}
              </h1>
              <p className="mt-6 text-[1.05rem] text-text-muted leading-[1.7] max-w-[54ch]">
                I am <strong className="font-semibold text-text">{creator.name}</strong>.{" "}
                {creator.summary}
              </p>
              <p className="mt-4 text-[0.98rem] text-text-muted leading-[1.7] max-w-[54ch]">
                Scholia Academic OS started from a simple observation: too many schools and colleges
                juggle disconnected spreadsheets, clunky portals, and unclear family communication.
                My goal was to design one calm, trustworthy workspace built for real academic routines.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button onClick={() => setContactDialogOpen(true)}>
                  <Mail className="w-4 h-4" aria-hidden="true" />
                  Connect with {creator.name.split(" ")[0]}
                </Button>
                <a
                  href={creator.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses("outline", "md")}
                >
                  {creator.linkedinLabel}
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={toggleSoundWithFeedback}
                  aria-pressed={soundEnabled}
                  className="min-h-[42px] px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-border bg-surface text-[0.82rem] font-medium text-text-muted hover:text-text hover:bg-surface-alt cursor-pointer transition-colors active:scale-[0.97]"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-accent-text" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  )}
                  Sound {soundEnabled ? "on" : "off"}
                </button>
                <button
                  type="button"
                  onClick={playTestCue}
                  className="min-h-[42px] px-3 inline-flex items-center rounded-[var(--radius-md)] border border-border-subtle bg-transparent text-[0.82rem] font-medium text-text-subtle hover:text-text hover:bg-surface-alt cursor-pointer transition-colors active:scale-[0.97]"
                >
                  Test sound
                </button>
              </div>
            </div>

            {/* Interactive Creator Identity Card (original typographic monogram — no fabricated portrait) */}
            <div className="lg:col-span-5 min-w-0">
              <div className="creator-card rounded-[var(--radius-xl)] border border-border bg-surface p-5 sm:p-7 shadow-[var(--shadow-md)] max-w-full overflow-hidden">
                <div className="flex items-center gap-4 pb-5 border-b border-border-subtle min-w-0">
                  <div
                    aria-hidden="true"
                    className="w-16 h-16 rounded-[var(--radius-lg)] border border-border bg-[var(--surface-inverted)] text-[var(--text-inverted)] font-display text-[1.75rem] font-medium flex items-center justify-center shrink-0 tracking-[-0.03em]"
                  >
                    {creator.monogram}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-[1.5rem] font-medium text-text leading-tight">
                      {creator.name}
                    </h2>
                    <p className="text-[0.875rem] text-text-muted mt-0.5">{creator.title}</p>
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  <div className="rounded-[var(--radius-md)] border border-border-subtle bg-bg/70 p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0 max-w-full">
                      <p className="text-[0.75rem] text-text-subtle">Direct email</p>
                      <p className="text-[0.84rem] sm:text-[0.88rem] font-mono text-text break-all sm:truncate">{creator.email}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleCopyEmail()}
                      aria-label={copied ? "Email copied" : "Copy email address"}
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {copied ? "Copied" : "Copy"}
                    </Button>
                  </div>

                  <p className="sr-only" aria-live="polite">
                    {copied ? `Copied ${creator.email} to clipboard.` : ""}
                  </p>

                  <a
                    href={creator.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-[var(--radius-md)] border border-border-subtle bg-bg/70 p-3.5 flex items-center justify-between gap-2 no-underline hover:border-accent transition-colors"
                  >
                    <div>
                      <p className="text-[0.75rem] text-text-subtle">Professional profile</p>
                      <p className="text-[0.88rem] font-medium text-text">Connect on LinkedIn</p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
                  </a>

                  <details className="faq-item rounded-[var(--radius-md)] border border-border-subtle bg-surface-alt/45 px-3.5 py-3">
                    <summary className="flex items-center justify-between gap-2 cursor-pointer text-[0.85rem] font-medium text-text">
                      <span>More contact routes</span>
                      <ChevronDown className="faq-chevron w-4 h-4 text-text-muted transition-transform" aria-hidden="true" />
                    </summary>
                    <div className="mt-3 flex flex-col gap-2 text-[0.84rem]">
                      <Link to="/contact?category=collaboration" className="text-accent-text hover:underline no-underline">
                        Collaboration enquiry
                      </Link>
                      <Link to="/contact?category=onboarding" className="text-accent-text hover:underline no-underline">
                        School &amp; college onboarding
                      </Link>
                      <Link to="/contact?category=security" className="text-accent-text hover:underline no-underline">
                        Private security disclosure
                      </Link>
                    </div>
                  </details>
                </div>

                <div className="mt-5 pt-4 border-t border-border-subtle flex items-center justify-between text-[0.8rem] text-text-subtle">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-accent-text" aria-hidden="true" />
                    Scholia Academic OS
                  </span>
                  <StatusBadge tone="accent">Creator</StatusBadge>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Values & Engineering Principles */}
      <section className="py-18 sm:py-22 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="max-w-[54ch] mb-10">
            <h2 className="font-display text-[clamp(1.75rem,3.2vw,2.4rem)] font-medium leading-[1.12] tracking-[-0.02em]">
              Principles behind the product
            </h2>
            <p className="mt-3 text-[0.98rem] text-text-muted leading-relaxed">
              Every architectural and visual decision in Scholia follows a short set of standards.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-x-12 gap-y-8 border-t border-border pt-8">
            {PRINCIPLES.map((item) => (
              <div
                key={item.title}
                className="scroll-reveal-card border-b border-border-subtle pb-7"
              >
                <h3 className="font-display text-[1.35rem] font-medium text-text tracking-[-0.015em]">{item.title}</h3>
                <p className="mt-2.5 text-[0.94rem] text-text-muted leading-[1.7] max-w-[46ch] m-0">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities & Vision */}
      <section className="py-18 sm:py-22">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6">
            <h2 className="font-display text-[clamp(1.6rem,3vw,2.2rem)] font-medium leading-[1.15]">
              What I focused on building
            </h2>
            <ul className="mt-5 space-y-3 list-none p-0 m-0">
              {CAPABILITIES.map((cap) => (
                <li key={cap} className="flex items-start gap-2.5 text-[0.94rem] text-text">
                  <Check className="w-4 h-4 text-success shrink-0 mt-1" aria-hidden="true" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-6">
            <div className="rounded-[var(--radius-xl)] border border-border bg-surface-alt/55 p-6 sm:p-8 h-full flex flex-col justify-between gap-6">
              <div>
                <h2 className="font-display text-[clamp(1.5rem,2.8vw,2rem)] font-medium leading-[1.15]">
                  Vision for Scholia
                </h2>
                <p className="mt-3 text-[0.95rem] text-text-muted leading-[1.7]">
                  Give educators, school leaders, college departments, students, and families software
                  that feels calm and dependable—without forcing institutions into bloated enterprise
                  rollouts or invasive tracking.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/demo" className={buttonClasses("primary", "sm")}>
                  Explore interactive demo
                </Link>
                <Link to="/contact" className={buttonClasses("outline", "sm")}>
                  Visit contact center
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Dialog
        open={contactDialogOpen}
        onClose={() => setContactDialogOpen(false)}
        title={`Contact ${creator.name}`}
        description="Choose how you would like to start a conversation. Email links open your local mail client."
        footer={
          <Button variant="outline" size="sm" onClick={() => setContactDialogOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="space-y-3">
          <a
            href={buildMailtoHref("Scholia — Collaboration Enquiry")}
            className="block rounded-[var(--radius-md)] border border-border bg-bg p-4 no-underline hover:border-accent transition-colors"
          >
            <p className="font-medium text-text">Email directly</p>
            <p className="text-[0.84rem] text-text-muted mt-0.5">{creator.email}</p>
          </a>
          <a
            href={creator.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-[var(--radius-md)] border border-border bg-bg p-4 no-underline hover:border-accent transition-colors"
          >
            <div>
              <p className="font-medium text-text">LinkedIn profile</p>
              <p className="text-[0.84rem] text-text-muted mt-0.5">Professional messages &amp; updates</p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          </a>
          <Link
            to="/contact"
            onClick={() => setContactDialogOpen(false)}
            className="block rounded-[var(--radius-md)] border border-border bg-surface-alt/50 p-4 no-underline hover:border-accent transition-colors"
          >
            <p className="font-medium text-text">Structured contact &amp; bug reports</p>
            <p className="text-[0.84rem] text-text-muted mt-0.5">
              11 tailored categories for enquiries, support, privacy, and security.
            </p>
          </Link>
        </div>
      </Dialog>
    </PublicLayout>
  );
}
