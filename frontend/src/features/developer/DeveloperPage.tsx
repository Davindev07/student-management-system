import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Mail,
  Volume2,
  VolumeX
} from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { buttonClasses, Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { buildMailtoHref, SITE_CONFIG } from "../../config/siteConfig";
import { usePreferences } from "../../context/PreferencesContext";

const PRINCIPLES = [
  {
    num: "01",
    title: "Calm over clutter",
    body: "Educators spend hours inside operational software. Every table, register, and form should lower cognitive load rather than compete for attention."
  },
  {
    num: "02",
    title: "Privacy & access by default",
    body: "Academic records deserve strict server-side boundaries, explicit guardian consent, and zero third-party tracking baked in from day one."
  },
  {
    num: "03",
    title: "Honest engineering",
    body: "Document what exists, avoid fabricated metrics or empty promises, and build dependable workflows on sustainable infrastructure."
  },
  {
    num: "04",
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
  const {
    soundEnabled,
    toggleSoundWithFeedback,
    scrollSoundEnabled,
    toggleScrollSoundWithFeedback,
    scrollSoundVolume,
    setScrollSoundVolume,
    playCue,
    playTestCue,
    lastSoundMessage
  } = usePreferences();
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
      {/* Editorial Masthead Hero */}
      <section className="py-12 sm:py-18 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-text-muted hover:text-text no-underline mb-8"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to {SITE_CONFIG.brandName}
          </Link>

          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-7 hero-enter">
              <p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-secondary-text m-0">
                {creator.title}
              </p>
              <h1 className="font-display text-[clamp(2.5rem,5.2vw,4rem)] font-medium leading-[1.03] tracking-[-0.03em] text-text mt-3 max-w-[15ch] m-0">
                {creator.headline}
              </h1>
              <p className="mt-6 text-[1.03rem] text-text-muted leading-[1.68] max-w-[54ch]">
                I am <strong className="font-semibold text-text">{creator.name}</strong>.{" "}
                {creator.summary}
              </p>
              <p className="mt-4 text-[0.96rem] text-text-muted leading-[1.68] max-w-[54ch]">
                Scholia Academic OS started from a simple observation: too many schools and colleges
                juggle disconnected spreadsheets, clunky portals, and unclear family communication.
                My goal was to design one calm, trustworthy workspace built for real academic routines.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button data-sound="custom" onClick={() => setContactDialogOpen(true)}>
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
              </div>
            </div>

            {/* Flat single masthead identity sheet with flush divide-y rows */}
            <div className="lg:col-span-5 min-w-0">
              <div className="creator-card border-t-2 border-accent bg-surface shadow-[var(--shadow-md)]">
                <div className="p-5 sm:p-6 flex items-center gap-4 border-b border-border-subtle">
                  <div
                    aria-hidden="true"
                    className="w-14 h-14 bg-[var(--surface-inverted)] text-[var(--text-inverted)] font-display text-[1.6rem] font-medium flex items-center justify-center shrink-0 tracking-[-0.03em]"
                  >
                    {creator.monogram}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-[1.45rem] font-medium text-text leading-tight m-0">
                      {creator.name}
                    </h2>
                    <p className="text-[0.85rem] text-text-muted mt-0.5 m-0">{creator.title}</p>
                  </div>
                </div>

                <dl className="divide-y divide-border-subtle m-0 px-5 sm:px-6">
                  <div className="py-3.5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5">
                    <dt className="col-span-2 font-mono text-[0.7rem] uppercase tracking-[0.06em] text-text-subtle">
                      Direct email
                    </dt>
                    <dd className="text-[0.84rem] sm:text-[0.88rem] font-mono text-text break-all sm:truncate m-0 min-w-0">
                      {creator.email}
                    </dd>
                    <dd className="m-0 shrink-0">
                      <Button
                        variant="ghost"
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
                    </dd>
                  </div>

                  <div className="py-3.5">
                    <dt className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-text-subtle">
                      Professional profile
                    </dt>
                    <dd className="m-0 mt-0.5">
                      <a
                        href={creator.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[0.9rem] font-medium text-accent-text hover:underline no-underline"
                      >
                        Connect on LinkedIn
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </dd>
                  </div>

                  <div className="py-3.5">
                    <dt className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-text-subtle">
                      Interaction audio (optional)
                    </dt>
                    <dd className="m-0 mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-2">
                      <button
                        type="button"
                        data-sound="custom"
                        onClick={toggleSoundWithFeedback}
                        aria-pressed={soundEnabled}
                        className="inline-flex items-center gap-1.5 text-[0.84rem] font-medium text-text hover:text-accent-text bg-transparent border-0 p-0 cursor-pointer"
                      >
                        {soundEnabled ? (
                          <Volume2 className="w-4 h-4 text-accent-text" aria-hidden="true" />
                        ) : (
                          <VolumeX className="w-4 h-4 text-text-muted" aria-hidden="true" />
                        )}
                        Sound {soundEnabled ? "on" : "off"}
                      </button>
                      <button
                        type="button"
                        data-sound="custom"
                        onClick={playTestCue}
                        className="text-[0.82rem] font-medium text-accent-text underline underline-offset-2 bg-transparent border-0 p-0 cursor-pointer"
                      >
                        Test sound
                      </button>
                      <label className="inline-flex items-center gap-1.5 text-[0.78rem] text-text-muted cursor-pointer">
                        <input
                          type="checkbox"
                          data-sound="custom"
                          checked={scrollSoundEnabled}
                          onChange={() => toggleScrollSoundWithFeedback()}
                        />
                        Section cues ({Math.round(scrollSoundVolume * 100)}%)
                      </label>
                      {scrollSoundEnabled && (
                        <input
                          type="range"
                          aria-label="Scroll section cue volume"
                          min={0}
                          max={1}
                          step={0.05}
                          value={scrollSoundVolume}
                          onChange={(e) => setScrollSoundVolume(Number(e.target.value))}
                          className="w-24 accent-[var(--accent)]"
                        />
                      )}
                    </dd>
                    {lastSoundMessage && (
                      <p aria-live="polite" className="text-[0.76rem] text-accent-text m-0 mt-1.5">
                        {lastSoundMessage}
                      </p>
                    )}
                  </div>

                </dl>

                <div className="px-5 sm:px-6 py-3.5 border-t border-border-subtle">
                  <details className="faq-item">
                    <summary className="flex items-center justify-between gap-2 cursor-pointer text-[0.85rem] font-medium text-text">
                      <span>More contact routes</span>
                      <ChevronDown className="faq-chevron w-4 h-4 text-text-muted transition-transform" aria-hidden="true" />
                    </summary>
                    <div className="mt-2.5 flex flex-col gap-1.5 text-[0.84rem]">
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

                <p className="sr-only" aria-live="polite">
                  {copied ? `Copied ${creator.email} to clipboard.` : ""}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Values & Engineering Principles */}
      <section className="py-16 sm:py-20 border-b border-border-subtle">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
          <div className="max-w-[54ch] mb-10">
            <h2 className="font-display text-[clamp(1.75rem,3.2vw,2.35rem)] font-medium leading-[1.12] tracking-[-0.02em] m-0">
              Principles behind the product
            </h2>
            <p className="mt-2.5 text-[0.96rem] text-text-muted leading-relaxed m-0">
              Every architectural and visual decision in Scholia follows a short set of standards.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-x-12 border-t border-border divide-y divide-border-subtle sm:divide-y-0">
            {PRINCIPLES.map((item) => (
              <div key={item.title} className="py-6 sm:border-b border-border-subtle">
                <span className="font-mono text-[0.74rem] text-accent-text tabular-nums">
                  {item.num}
                </span>
                <h3 className="font-display text-[1.3rem] font-medium text-text tracking-[-0.015em] mt-1 m-0">
                  {item.title}
                </h3>
                <p className="mt-2 text-[0.92rem] text-text-muted leading-[1.66] max-w-[46ch] m-0">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities & Left-Ruled Vision Pull-Note */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8 grid lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6">
            <h2 className="font-display text-[clamp(1.6rem,3vw,2.15rem)] font-medium leading-[1.15] m-0">
              What I focused on building
            </h2>
            <ul className="mt-5 divide-y divide-border-subtle border-t border-b border-border list-none p-0 m-0">
              {CAPABILITIES.map((cap) => (
                <li key={cap} className="py-3 text-[0.92rem] text-text leading-snug">
                  {cap}
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6 lg:border-l-2 border-secondary lg:pl-8 pt-2">
            <p className="font-mono text-[0.72rem] uppercase tracking-[0.07em] text-secondary-text m-0">
              Vision
            </p>
            <p className="mt-3 font-display text-[clamp(1.35rem,2.4vw,1.75rem)] font-normal leading-[1.4] text-text m-0">
              “Give educators, school leaders, college departments, students, and families software
              that feels calm and dependable—without bloated rollouts or invasive tracking.”
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/demo" className={buttonClasses("primary", "sm")}>
                Explore interactive demo
              </Link>
              <Link to="/contact" className={buttonClasses("outline", "sm")}>
                Visit contact center
              </Link>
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
        <div className="divide-y divide-border-subtle border-t border-b border-border">
          <a
            href={buildMailtoHref("Scholia — Collaboration Enquiry")}
            className="block py-3.5 no-underline hover:bg-surface-alt/40 px-2 transition-colors"
          >
            <p className="font-medium text-text m-0">Email directly</p>
            <p className="text-[0.84rem] font-mono text-text-muted mt-0.5 m-0">{creator.email}</p>
          </a>
          <a
            href={creator.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between py-3.5 no-underline hover:bg-surface-alt/40 px-2 transition-colors"
          >
            <div>
              <p className="font-medium text-text m-0">LinkedIn profile</p>
              <p className="text-[0.84rem] text-text-muted mt-0.5 m-0">Professional messages &amp; updates</p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-text-muted shrink-0" aria-hidden="true" />
          </a>
          <Link
            to="/contact"
            onClick={() => setContactDialogOpen(false)}
            className="block py-3.5 no-underline hover:bg-surface-alt/40 px-2 transition-colors"
          >
            <p className="font-medium text-text m-0">Structured contact &amp; bug reports</p>
            <p className="text-[0.84rem] text-text-muted mt-0.5 m-0">
              11 tailored categories for enquiries, support, privacy, and security.
            </p>
          </Link>
        </div>
      </Dialog>
    </PublicLayout>
  );
}
