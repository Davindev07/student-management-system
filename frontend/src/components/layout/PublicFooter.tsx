import { Link } from "react-router-dom";
import { Volume2, VolumeX } from "lucide-react";
import { BrandMark } from "../ui/BrandMark";
import { SITE_CONFIG } from "../../config/siteConfig";
import { usePreferences } from "../../context/PreferencesContext";

export function PublicFooter() {
  const { soundEnabled, toggleSoundWithFeedback, playTestCue } = usePreferences();

  return (
    <footer className="border-t border-border bg-surface py-12 sm:py-14">
      <div className="mx-auto max-w-[var(--container-max)] px-5 sm:px-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-8 pb-10 border-b border-border-subtle">
          <div className="sm:col-span-2">
            <Link to="/" className="no-underline inline-flex">
              <BrandMark subtitle="Academic OS" />
            </Link>
            <p className="mt-4 text-[0.9rem] text-text-muted max-w-[40ch] leading-relaxed">
              {SITE_CONFIG.tagline} Built for schools and colleges with clear role boundaries,
              consent-gated family access, and zero ad tracking.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleSoundWithFeedback}
                aria-pressed={soundEnabled}
                className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-[var(--radius-md)] border border-border bg-bg text-[0.8rem] font-medium text-text-muted hover:text-text hover:bg-surface-alt cursor-pointer transition-colors active:scale-[0.97]"
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-accent-text" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Interface sound: {soundEnabled ? "On" : "Off"}</span>
              </button>
              <button
                type="button"
                onClick={playTestCue}
                className="min-h-[36px] px-2.5 inline-flex items-center rounded-[var(--radius-md)] border border-border-subtle bg-transparent text-[0.78rem] font-medium text-text-subtle hover:text-text hover:bg-surface-alt cursor-pointer transition-colors active:scale-[0.97]"
              >
                Test sound
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-[0.85rem] font-semibold text-text mb-3">Product</h3>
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
            <h3 className="text-[0.85rem] font-semibold text-text mb-3">Access &amp; Support</h3>
            <ul className="space-y-2 list-none p-0 m-0 text-[0.875rem]">
              <li>
                <Link to="/login" className="text-text-muted hover:text-text no-underline">
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-text-muted hover:text-text no-underline">
                  Join with invitation
                </Link>
              </li>
              <li>
                <Link to="/reset-password" className="text-text-muted hover:text-text no-underline">
                  Password recovery
                </Link>
              </li>
              <li>
                <Link to="/help" className="text-text-muted hover:text-text no-underline">
                  Help center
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
            <h3 className="text-[0.85rem] font-semibold text-text mb-3">Trust &amp; Creator</h3>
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

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[0.8125rem] text-text-subtle">
          <p className="m-0">
            © {new Date().getFullYear()} {SITE_CONFIG.productName} · Essential cookies only · Zero third-party trackers.
          </p>
          <p className="m-0">Public demo runs locally with fictional records.</p>
        </div>
      </div>
    </footer>
  );
}
