import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Building2, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/FormControls";
import { Card, CardContent } from "../../components/ui/Surface";
import { Tabs } from "../../components/ui/Tabs";
import { apiV1, ApiError } from "../../lib/v1Api";

type RegisterTab = "invite" | "institution";

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get("token") || "";
  const [tab, setTab] = useState<RegisterTab>("invite");

  const [token, setToken] = useState(initialToken);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    email: string;
    fullName: string;
    roles: string[];
    institutionName?: string;
    mfaRecommended?: boolean;
  } | null>(null);

  const handleAccept = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!token.trim() || token.trim().length < 32) {
      setError("Paste the complete single-use invitation token provided by your administrator.");
      return;
    }
    if (password.length < 12) {
      setError("Choose a password of at least 12 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiV1<{
        email: string;
        fullName: string;
        roles: string[];
        institution: { name: string } | null;
        mfaRecommended?: boolean;
      }>("/invitations/accept", {
        method: "POST",
        json: {
          token: token.trim(),
          password,
          ...(fullName.trim() ? { fullName: fullName.trim() } : {})
        }
      });
      setResult({
        email: res.email,
        fullName: res.fullName,
        roles: res.roles,
        institutionName: res.institution?.name,
        mfaRecommended: res.mfaRecommended
      });
      setToken("");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not complete invitation activation. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="py-14 sm:py-20" data-sound-sensitive="true">
        <div className="mx-auto max-w-[680px] px-5 sm:px-8">
          <div className="mb-8 text-center">
            <h1 className="font-display text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.08] tracking-[-0.028em]">
              Join Scholia
            </h1>
            <p className="mt-3 text-[0.98rem] text-text-muted leading-relaxed">
              Scholia is institution-controlled. New accounts are created only through a verified
              administrator invitation—public administrator registration is never permitted.
            </p>
          </div>

          <Card>
            <CardContent className="p-6 sm:p-8">
              <Tabs<RegisterTab>
                ariaLabel="Account onboarding option"
                value={tab}
                onChange={setTab}
                silent
                className="mb-6"
                options={[
                  { id: "invite", label: "Accept invitation" },
                  { id: "institution", label: "Request institution access" }
                ]}
              />

              {tab === "invite" ? (
                result ? (
                  <div className="space-y-4 text-center py-4">
                    <CheckCircle2 className="w-10 h-10 text-success mx-auto" aria-hidden="true" />
                    <h2 className="font-display text-[1.5rem] font-medium text-text">
                      Account activated
                    </h2>
                    <p className="text-[0.92rem] text-text-muted max-w-[42ch] mx-auto">
                      Welcome, <strong className="text-text">{result.fullName}</strong> (
                      <span className="font-mono text-[0.86rem]">{result.email}</span>). Your
                      server-assigned role is <strong className="text-text">{result.roles.join(", ")}</strong>
                      {result.institutionName ? ` at ${result.institutionName}` : ""}.
                    </p>
                    {result.mfaRecommended && (
                      <p className="rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft p-3 text-[0.85rem] text-text max-w-[44ch] mx-auto">
                        Administrator accounts must enroll an authenticator app (TOTP MFA) on first sign-in.
                      </p>
                    )}
                    <div className="pt-2">
                      <Link to="/login" className={buttonClasses("primary", "md")}>
                        Continue to sign in
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleAccept} className="space-y-4" noValidate>
                    <h2 className="visually-hidden">Accept an account invitation</h2>
                    {error && (
                      <div
                        role="alert"
                        className="rounded-[var(--radius-md)] border border-danger/40 bg-danger-soft px-4 py-3 text-[0.875rem] text-danger"
                      >
                        {error}
                      </div>
                    )}

                    <Field
                      label="Single-use invitation token"
                      htmlFor="invite-token"
                      required
                      hint="Provided privately by your institution administrator."
                    >
                      <Input
                        id="invite-token"
                        autoComplete="off"
                        className="font-mono text-[0.86rem]"
                        value={token}
                        onChange={(e) => setToken(e.target.value)}
                        placeholder="Paste invitation token..."
                      />
                    </Field>

                    <Field
                      label="Full name (optional override)"
                      htmlFor="invite-name"
                      hint="Leave blank to use the name entered by your administrator."
                    >
                      <Input
                        id="invite-name"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </Field>

                    <Field
                      label="Create password"
                      htmlFor="invite-password"
                      required
                      hint="Minimum 12 characters. Stored securely with OWASP scrypt hashing."
                    >
                      <Input
                        id="invite-password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </Field>

                    <Field label="Confirm password" htmlFor="invite-password-confirm" required>
                      <Input
                        id="invite-password-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </Field>

                    <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                      {submitting ? "Activating account..." : "Activate account"}
                    </Button>

                    <p className="text-[0.8rem] text-text-subtle flex items-start gap-2 pt-2 m-0">
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-accent-text" aria-hidden="true" />
                      <span>
                        Your institution, email, and role are determined strictly by the
                        server-side invitation record and cannot be modified here.
                      </span>
                    </p>
                  </form>
                )
              ) : (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <Building2 className="w-5 h-5 text-accent-text shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h2 className="font-display text-[1.35rem] font-medium text-text">
                        Setting up a new school or college
                      </h2>
                      <p className="mt-1.5 text-[0.92rem] text-text-muted leading-relaxed">
                        New institutional workspaces are provisioned through an operator-reviewed
                        onboarding flow so administrator privileges and student data remain
                        strictly protected from day one.
                      </p>
                    </div>
                  </div>
                  <ol className="list-decimal pl-5 space-y-2 text-[0.9rem] text-text-muted">
                    <li>Send an institutional enquiry noting school or college structure.</li>
                    <li>Confirm academic hierarchy, administrator identity, and data governance terms.</li>
                    <li>Initial administrator completes secure setup and mandatory TOTP MFA enrollment.</li>
                  </ol>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <Link
                      to="/contact?category=onboarding"
                      className={buttonClasses("primary", "md")}
                    >
                      Request institutional access
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <Link to="/demo" className={buttonClasses("outline", "md")}>
                      Try interactive demo
                    </Link>
                  </div>
                </div>
              )}

              <div className="mt-6 pt-5 border-t border-border-subtle flex flex-wrap justify-between gap-2 text-[0.85rem]">
                <Link to="/login" className="text-accent-text hover:underline no-underline font-medium">
                  Already have an account? Sign in
                </Link>
                <Link to="/help" className="text-text-muted hover:text-text no-underline">
                  Need help?
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </PublicLayout>
  );
}
