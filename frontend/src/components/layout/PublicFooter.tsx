import { Link } from "react-router-dom";
import { Volume2, VolumeX } from "lucide-react";
import { BrandMark } from "../ui/BrandMark";
import { SITE_CONFIG } from "../../config/siteConfig";
import { usePreferences } from "../../context/PreferencesContext";

export function PublicFooter() {
  const { soundEnabled, toggleSoundWithFeedback, scrollSoundEnabled, toggleScrollSoundWithFeedback, playTestCue, lastSoundMessage, lastSoundStatus } = usePreferences();

  return (
    <footer className="border-t border-border bg-surface py-12 sm:py-14">
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-8 pb-10 border-b border-border-subtle">
          <div className="sm:col-span-2">
            <Link to="/" className="no-underline inline-flex">
              <BrandMark subtitle="Academic OS" />
            </Link>
            <p className="mt-4 text-[0.875rem] text-text-muted max-w-[40ch] leading-relaxed">
              {SITE_CONFIG.tagline} Built for schools and colleges with clear role boundaries,
              consent-gated family access, and zero ad tracking.
            </p>
          </div>

          <div>
            <h3 className="text-[0.8rem] uppercase tracking-[0.06em] font-semibold text-text-subtle mb-3">
              Product
            </h3>
            <ul className="space-y-2 list-none p-0 m-0 text-[0.875rem]">
              <li>
                <Link to="/#ecosystem" className="text-text-muted hover:text-text no-underline">
                  School &amp; college model
                </Link>
              </li>
              <li>
                <Link to="/#workspaces" className="text-text-muted hover:text-text no-underline">
                  Six role workspaces
                </Link>
              </li>
              <li>
                <Link to="/#operations" className="text-text-muted hover:text-text no-underline">
                  Academic workflows
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="text-text-muted hover:text-text no-underline">
                  Pricing &amp; plans
                </Link>
              </li>
              <li>
                <Link to="/demo" className="text-text-muted hover:text-text no-underline">
                  Interactive demo
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[0.8rem] uppercase tracking-[0.06em] font-semibold text-text-subtle mb-3">
              Access &amp; Support
            </h3>
            <ul className="space-y-2 list-none p-0 m-0 text-[0.875rem]">
              <li>
                <Link to="/login" className="text-text-muted hover:text-text no-underline">
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-text-muted hover:text-text no-underline">
                  Get started &amp; sample
                </Link>
              </li>
              <li>
                <Link to="/reset-password" className="text-text-muted hover:text-text no-underline">
                  Password recovery
                </Link>
              </li>
              <li>
                <Link to="/help" className="text-text-muted hover:text-text no-underline">
                  User guide &amp; help
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-text-muted hover:text-text no-underline">
                  Contact &amp; feedback
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[0.8rem] uppercase tracking-[0.06em] font-semibold text-text-subtle mb-3">
              Trust &amp; Creator
            </h3>
            <ul className="space-y-2 list-none p-0 m-0 text-[0.875rem]">
              <li>
                <Link to="/security" className="text-text-muted hover:text-text no-underline">
                  Security overview
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="text-text-muted hover:text-text no-underline">
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-text-muted hover:text-text no-underline">
                  Terms of use
                </Link>
              </li>
              <li>
                <Link to="/developer" className="text-text-muted hover:text-text no-underline">
                  Created by {SITE_CONFIG.creator.name}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col md:flex-row md:items-center justify-between gap-4 text-[0.8rem] text-text-subtle">
          <div className="space-y-0.5">
            <p className="m-0">
              © {new Date().getFullYear()} {SITE_CONFIG.productName} · Essential cookies only · Zero third-party trackers.
            </p>
            <p className="m-0">Interactive demo runs locally with fictional records.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-sound="custom"
              onClick={toggleSoundWithFeedback}
              aria-pressed={soundEnabled}
              className="inline-flex items-center gap-1.5 text-[0.8rem] font-medium text-text-muted hover:text-text bg-transparent border-0 p-1 cursor-pointer transition-colors"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-accent-text" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Sound {soundEnabled ? "on" : "off"}</span>
            </button>
            <span aria-hidden="true" className="text-border-strong">·</span>
            <button
              type="button"
              data-sound="custom"
              onClick={toggleScrollSoundWithFeedback}
              aria-pressed={scrollSoundEnabled}
              className="text-[0.8rem] font-medium text-text-muted hover:text-text bg-transparent border-0 p-1 cursor-pointer transition-colors"
            >
              Scroll cues {scrollSoundEnabled ? "on" : "off"}
            </button>
            <span aria-hidden="true" className="text-border-strong">·</span>
            <button
              type="button"
              data-sound="custom"
              onClick={playTestCue}
              className="text-[0.8rem] font-medium text-text-subtle hover:text-text underline underline-offset-2 bg-transparent border-0 p-1 cursor-pointer transition-colors"
            >
              Test sound
            </button>
            {lastSoundMessage && (
              <span
                role="status"
                aria-live="polite"
                className={`text-[0.75rem] ${lastSoundStatus === "blocked" ? "text-warning" : "text-accent-text"}`}
              >
                {lastSoundMessage}
              </span>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
