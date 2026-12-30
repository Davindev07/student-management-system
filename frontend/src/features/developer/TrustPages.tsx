import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Mail } from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { buttonClasses } from "../../components/ui/Button";
import { SITE_CONFIG } from "../../config/siteConfig";

function PolicyShell({
  eyebrow,
  title,
  subtitle,
  children
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <PublicLayout>
      <article className="py-12 sm:py-18">
        <div className="mx-auto max-w-[820px] px-5 sm:px-8">
          <p className="font-mono text-[0.74rem] uppercase tracking-[0.08em] text-accent-text m-0">
            {eyebrow}
          </p>
          <h1 className="font-display text-[clamp(2.1rem,4.2vw,3.1rem)] font-medium leading-[1.08] tracking-[-0.028em] mt-2.5 m-0">
            {title}
          </h1>
          <p className="mt-3.5 text-[1rem] text-text-muted leading-[1.66] m-0 pb-7 border-b border-border">
            {subtitle}
          </p>
          <div className="mt-8 space-y-8 text-[0.94rem] text-text leading-[1.72]">
            {children}
          </div>
          <div className="mt-12 pt-6 border-t border-border-subtle flex flex-wrap items-center justify-between gap-4 text-[0.875rem]">
            <span className="text-text-muted">
              Questions? Email{" "}
              <a
                href={`mailto:${SITE_CONFIG.privacyEmail}`}
                className="font-mono text-accent-text hover:underline no-underline"
              >
                {SITE_CONFIG.privacyEmail}
              </a>
            </span>
            <Link to="/contact" className={buttonClasses("outline", "sm")}>
              <Mail className="w-4 h-4" aria-hidden="true" />
              Contact center
            </Link>
          </div>
        </div>
      </article>
    </PublicLayout>
  );
}

export function PrivacyPage() {
  return (
    <PolicyShell
      eyebrow="Privacy & data governance"
      title="Privacy policy"
      subtitle="Draft policy for institutional review before commercial operation. Describes Scholia's actual data inventory, essential cookies, and zero-tracking architecture."
    >
      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">1. Data inventory &amp; purposes</h2>
        <p className="text-text-muted m-0">
          Scholia stores only records required to operate an institution&apos;s academic workspace:
          user account identifiers (name, email, role, hashed password), session metadata, optional
          encrypted TOTP MFA factors, academic hierarchy structures, student/faculty profiles,
          attendance, timetables, assessments, assignments (text and validated links), leave
          requests, scoped notices, guardian links with consent states, and append-only redacted
          audit logs.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">2. Institutional responsibility &amp; consent</h2>
        <p className="text-text-muted m-0">
          Each school or college using Scholia acts as the primary controller/data fiduciary for the
          student, staff, and family records it adds. Guardian access is strictly opt-in through
          explicit administrator links, and adult college students require documented consent where
          institutional policy enables it. Revoking a guardian link terminates access immediately.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">3. Cookies &amp; browser storage</h2>
        <ul className="list-disc pl-5 space-y-1.5 text-text-muted m-0">
          <li>
            <code className="font-mono text-[0.86rem] text-text">scholia_session</code> — strictly
            essential opaque session cookie (<code>HttpOnly</code>, <code>Secure</code> in
            production, <code>SameSite=Lax</code>). No raw session token is stored in the database.
          </li>
          <li>
            <code className="font-mono text-[0.86rem] text-text">scholia_csrf</code> — strictly
            essential double-submit CSRF token cookie for state-changing requests.
          </li>
          <li>
            Local browser storage holds only non-sensitive UI preferences (theme, reduced motion,
            optional sound switch/volume, table density) and user-scoped shortcut lists that clear on
            sign-out. No advertising cookies, fingerprinting, or third-party analytics exist.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">4. Infrastructure &amp; external requests</h2>
        <p className="text-text-muted m-0">
          Application hosting runs on Vercel and database storage runs on MongoDB Atlas (isolated
          per environment). Fonts load from Google Fonts; QR codes for authenticator enrollment are
          generated locally in your browser so MFA secrets are never sent to external image
          services. Scholia does not integrate external email senders, AI APIs, or payment processors.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">5. Statutory context (India DPDP)</h2>
        <p className="text-text-muted m-0">
          Under India&apos;s Digital Personal Data Protection (DPDP) Act, 2023 and the DPDP Rules,
          2025 (officially notified November 13–14, 2025 by MeitY), rules follow a staggered
          commencement schedule: preliminary and Board provisions immediately, Consent Manager
          registration after 1 year, and core Data Fiduciary, notice, safeguard, breach notification,
          and Data Principal rights obligations after 18 months. Institutions should review local
          applicable laws before live deployment. Scholia does not claim formal DPDP, GDPR, FERPA,
          COPPA, SOC 2, or ISO certification.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">6. Access, correction &amp; deletion requests</h2>
        <p className="text-text-muted m-0">
          Students, parents, and staff should first contact their institution administrator for
          profile updates or archival requests. Institutional retention obligations may require
          preserving certain academic records as archived rather than permanently erased. Privacy
          enquiries can also be directed to{" "}
          <Link to="/contact?category=privacy" className="text-accent-text underline underline-offset-2">
            our privacy contact channel
          </Link>
          .
        </p>
      </section>
    </PolicyShell>
  );
}

export function TermsPage() {
  return (
    <PolicyShell
      eyebrow="Terms of use"
      title="Terms of use"
      subtitle="Clear, plain-language draft terms for institutional evaluation and review. Formal legal terms should be finalized prior to any paid commercial agreement."
    >
      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">1. Acceptable institutional use</h2>
        <p className="text-text-muted m-0">
          Users may access only the records and workflows authorized for their assigned role and
          institution. Attempting to bypass access controls, enumerate accounts, probe production
          systems, or upload malicious links is prohibited.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">2. Account &amp; credential responsibility</h2>
        <p className="text-text-muted m-0">
          Administrators control invitations, role assignments, and guardian links. Privileged
          administrators must maintain active authenticator-based MFA and store one-time recovery
          codes securely offline. Users should sign out on shared devices.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">3. Public interactive demo</h2>
        <p className="text-text-muted m-0">
          The interactive demo runs locally in your browser with fictional records solely for
          product exploration. Do not enter real student personal information into the public demo.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">4. Availability &amp; commercial terms</h2>
        <p className="text-text-muted m-0">
          Evaluation and starter deployments are provided as-is without SLA guarantees or uptime
          warranties. Paid institutional terms, backups, retention schedules, and commercial hosting
          eligibility must be confirmed in writing before launching any paid operation.
        </p>
      </section>
    </PolicyShell>
  );
}

export function SecurityPage() {
  return (
    <PolicyShell
      eyebrow="Security architecture"
      title="Security overview"
      subtitle="Transparent summary of the controls implemented in Scholia Academic OS. OWASP ASVS 5.0 Level 2 is used as our verification reference—not claimed as a formal certification."
    >
      <div className="grid sm:grid-cols-2 border-b border-border divide-y divide-border-subtle sm:divide-y-0">
        {[
          {
            num: "01",
            title: "Password hashing",
            body: "OWASP-aligned scrypt (N=65536, r=8, p=2) with per-user salts, timing-safe comparison, and transparent hash-version upgrades on sign-in."
          },
          {
            num: "02",
            title: "TOTP MFA & encryption",
            body: "Secrets encrypted at rest with AES-256-GCM, atomic time-step replay prevention, atomic recovery-code consumption, and local browser QR rendering."
          },
          {
            num: "03",
            title: "Sessions & CSRF",
            body: "Opaque session tokens stored solely as SHA-256 hashes, HttpOnly/Secure/SameSite=Lax cookies, Origin verification, and double-submit CSRF tokens."
          },
          {
            num: "04",
            title: "Deny-by-default authorization",
            body: "Six server-enforced roles, institution scoping on queries, explicit guardian links, adult-student consent checks, and unpublished-marks gating."
          },
          {
            num: "05",
            title: "Safe exports & inputs",
            body: "Zod schema validation, ObjectId checks, CSV formula-injection neutralization (CWE-1236), and Cache-Control: no-store across authenticated APIs."
          },
          {
            num: "06",
            title: "Auditability",
            body: "Append-only redacted audit logs persisted synchronously on security-critical workflows with automatic stripping of sensitive keys."
          }
        ].map((item, idx) => (
          <div
            key={item.title}
            className={`py-5 sm:border-b border-border-subtle ${idx % 2 === 1 ? "sm:pl-8 sm:border-l" : "sm:pr-8"}`}
          >
            <span className="font-mono text-[0.72rem] text-accent-text tabular-nums">{item.num}</span>
            <h2 className="text-[1rem] font-semibold text-text mt-1 m-0">{item.title}</h2>
            <p className="mt-1.5 text-[0.875rem] text-text-muted m-0 leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>

      <section className="space-y-2 pt-2">
        <h2 className="font-display text-[1.4rem] font-medium m-0">Known boundaries &amp; responsible disclosure</h2>
        <p className="text-text-muted m-0">
          Free-tier infrastructure does not include enterprise SLA guarantees, managed DDoS
          contracts, or continuous third-party penetration testing. If you discover a potential
          security issue, please report it privately via{" "}
          <Link to="/contact?category=security" className="text-accent-text underline underline-offset-2">
            our responsible vulnerability reporting channel
          </Link>{" "}
          without testing live production accounts or exposing user data.
        </p>
      </section>
    </PolicyShell>
  );
}

export function HelpPage() {
  return (
    <PolicyShell
      eyebrow="Help center"
      title="Getting started with Scholia"
      subtitle="Quick guidance for administrators, leadership, faculty, students, and guardians."
    >
      <div className="grid sm:grid-cols-2 border-b border-border divide-y divide-border-subtle sm:divide-y-0">
        {[
          {
            num: "01",
            title: "Signing in & mandatory MFA",
            body: "Use your institution email and password at /login. Administrators must enroll an authenticator app on first sign-in and save their one-time recovery codes."
          },
          {
            num: "02",
            title: "Joining via invitation",
            body: "Administrators issue single-use invite links from Users & Roles → Invitations. Recipients open /register, paste their token, and choose a 12+ character password."
          },
          {
            num: "03",
            title: "Password recovery",
            body: "Because Scholia avoids external email APIs, administrators generate short-lived single-use reset tokens and deliver them privately. Redeem tokens at /reset-password."
          },
          {
            num: "04",
            title: "Sessions & preferences",
            body: "Inside Workspace → Account & Settings you can switch Light/Dark/System theme, adjust reduced motion, enable optional low-volume sounds, and revoke other active sessions."
          }
        ].map((card, idx) => (
          <div
            key={card.title}
            className={`py-5 sm:border-b border-border-subtle ${idx % 2 === 1 ? "sm:pl-8 sm:border-l" : "sm:pr-8"}`}
          >
            <span className="font-mono text-[0.72rem] text-accent-text tabular-nums">{card.num}</span>
            <h2 className="text-[1rem] font-semibold text-text mt-1 m-0">{card.title}</h2>
            <p className="mt-1.5 text-[0.875rem] text-text-muted m-0 leading-relaxed">{card.body}</p>
          </div>
        ))}
      </div>

      <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[1.3rem] font-medium text-text m-0">
            Still need assistance?
          </h2>
          <p className="text-[0.9rem] text-text-muted mt-1 m-0">
            Reach our support center with your question or a reproducible bug report.
          </p>
        </div>
        <Link to="/contact?category=support" className={buttonClasses("primary", "sm", "shrink-0")}>
          Open support center
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </PolicyShell>
  );
}
