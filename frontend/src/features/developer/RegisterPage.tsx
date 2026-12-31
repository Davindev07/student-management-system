import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { PublicLayout } from "../../components/layout/PublicLayout";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Field, Input, Select } from "../../components/ui/FormControls";
import { Tabs } from "../../components/ui/Tabs";
import { useAuth } from "../../context/AuthContext";
import { apiV1, ApiError, type AuthSessionPayload } from "../../lib/v1Api";

type RegisterMode = "sample" | "invite" | "institution";

const SAMPLE_PERSONAS = [
  { role: "Administrator", name: "Scholia Demo Administrator", email: "admin@scholia.example" },
  { role: "Principal / Director", name: "Dr. Ananya Mehta", email: "ananya.mehta@scholia.example" },
  { role: "HOD / Supervisor", name: "Rohan Shah", email: "rohan.shah@scholia.example" },
  { role: "Teacher / Faculty", name: "Priya Desai", email: "priya.desai@scholia.example" },
  { role: "Student", name: "Aarav Joshi", email: "aarav.joshi@scholia.example" },
  { role: "Parent / Guardian", name: "Rajesh Joshi", email: "rajesh.joshi@scholia.example" }
] as const;

export function RegisterPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { applySession } = useAuth();

  const initialToken = searchParams.get("token") || "";
  const rawMode = searchParams.get("mode");
  const initialMode: RegisterMode = initialToken
    ? "invite"
    : rawMode === "institution"
      ? "institution"
      : rawMode === "invite"
        ? "invite"
        : "sample";

  const [mode, setMode] = useState<RegisterMode>(initialMode);

  // Sample workspace state
  const [institutionType, setInstitutionType] = useState<"school" | "college">("college");
  const [workspaceName, setWorkspaceName] = useState("");
  const [adminName, setAdminName] = useState("Scholia Demo Administrator");
  const [sampleEmail, setSampleEmail] = useState("");
  const [samplePassword, setSamplePassword] = useState("");
  const [sampleConfirm, setSampleConfirm] = useState("");
  const [creatingSample, setCreatingSample] = useState(false);
  const [sampleError, setSampleError] = useState("");

  // Invitation activation state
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

  useEffect(() => {
    const title =
      mode === "invite"
        ? "Accept Invitation | Scholia Academic OS"
        : mode === "institution"
          ? "Manage My Institution | Scholia Academic OS"
          : "Try Sample Workspace | Scholia Academic OS";
    document.title = title;
  }, [mode]);

  const handleModeChange = (next: RegisterMode) => {
    setMode(next);
    setSampleError("");
    setError("");
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("mode", next);
    if (next !== "invite") nextParams.delete("token");
    setSearchParams(nextParams, { replace: true });
  };

  const handleCreateSample = async (event: React.FormEvent) => {
    event.preventDefault();
    setSampleError("");
    if (!sampleEmail.trim() || !sampleEmail.includes("@")) {
      setSampleError("Enter a valid email address for signing back into your sample workspace.");
      return;
    }
    if (samplePassword.length < 12) {
      setSampleError("Choose a password of at least 12 characters.");
      return;
    }
    if (samplePassword !== sampleConfirm) {
      setSampleError("Passwords do not match.");
      return;
    }

    setCreatingSample(true);
    try {
      const payload = await apiV1<AuthSessionPayload>("/sandbox/create", {
        method: "POST",
        json: {
          institutionType,
          ...(workspaceName.trim() ? { workspaceName: workspaceName.trim() } : {}),
          fullName: adminName.trim() || "Scholia Demo Administrator",
          email: sampleEmail.trim(),
          password: samplePassword
        }
      });
      applySession(payload);
      setSamplePassword("");
      setSampleConfirm("");
      navigate("/platform");
    } catch (err) {
      setSampleError(
        err instanceof ApiError
          ? err.message
          : "Could not create your sample workspace right now. Try the instant demo at /demo."
      );
    } finally {
      setCreatingSample(false);
    }
  };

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
      <section className="py-12 sm:py-18" data-sound-sensitive="true">
        <div className="mx-auto max-w-[1040px] px-5 sm:px-8">
          <div className="max-w-[62ch] mb-8">
            <h1 className="font-display text-[clamp(2.1rem,4.4vw,3.3rem)] font-medium leading-[1.06] tracking-[-0.03em] text-text">
              Start exploring Scholia
            </h1>
            <p className="mt-3 text-[1rem] text-text-muted leading-relaxed">
              Pick the option that fits you best. Demo and sample data stay strictly separate from
              real school and college records.
            </p>
          </div>

          <div
            role="region"
            aria-label="Three ways to get started"
            className="mb-10 grid sm:grid-cols-3 gap-px bg-border-subtle border border-border rounded-[var(--radius-lg)] overflow-hidden"
          >
            <Link
              to="/demo"
              className="bg-surface hover:bg-surface-alt/70 p-4 no-underline transition-colors flex flex-col gap-1"
            >
              <span className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-accent-text">
                1 · No account needed
              </span>
              <span className="font-display text-[1.12rem] font-medium text-text">
                Explore Demo
              </span>
              <span className="text-[0.82rem] text-text-muted leading-snug">
                Try all six roles instantly inside your browser.
              </span>
            </Link>
            <button
              type="button"
              data-sound="off"
              onClick={() => handleModeChange("sample")}
              className={`text-left p-4 cursor-pointer transition-colors flex flex-col gap-1 border-0 ${
                mode === "sample"
                  ? "bg-accent-soft/75"
                  : "bg-surface hover:bg-surface-alt/70"
              }`}
            >
              <span className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-accent-text">
                2 · Ready-to-use sandbox
              </span>
              <span className="font-display text-[1.12rem] font-medium text-text">
                Try Sample Workspace
              </span>
              <span className="text-[0.82rem] text-text-muted leading-snug">
                Private 7-day space with example students &amp; switchable roles.
              </span>
            </button>
            <button
              type="button"
              data-sound="off"
              onClick={() => handleModeChange("institution")}
              className={`text-left p-4 cursor-pointer transition-colors flex flex-col gap-1 border-0 ${
                mode === "institution"
                  ? "bg-accent-soft/75"
                  : "bg-surface hover:bg-surface-alt/70"
              }`}
            >
              <span className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-accent-text">
                3 · Real school or college
              </span>
              <span className="font-display text-[1.12rem] font-medium text-text">
                Manage My Institution
              </span>
              <span className="text-[0.82rem] text-text-muted leading-snug">
                Reviewed setup &amp; verified staff, student, and parent access.
              </span>
            </button>
          </div>

          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left column — 3 clear paths, zero redundant card boxes */}
            <div className="lg:col-span-7 min-w-0 border-t border-border pt-6">
              <Tabs<RegisterMode>
                ariaLabel="Onboarding path"
                value={mode}
                onChange={handleModeChange}
                silent
                className="mb-7 w-full flex flex-wrap justify-between sm:justify-start sm:inline-flex sm:w-auto gap-1"
                options={[
                  { id: "sample", label: "Create sample workspace", shortLabel: "Sample" },
                  { id: "invite", label: "Accept invitation", shortLabel: "Invite" },
                  { id: "institution", label: "Real institution", shortLabel: "Institution" }
                ]}
              />

              {mode === "sample" ? (
                <form onSubmit={handleCreateSample} className="space-y-4" noValidate>
                  <div>
                    <h2 className="font-display text-[1.45rem] font-medium text-text">
                      Launch your own sample workspace
                    </h2>
                    <p className="mt-1 text-[0.9rem] text-text-muted leading-relaxed">
                      Creates a private 7-day space filled with ready-to-use example students,
                      attendance, timetables, exams, assignments, leaves, notices, and six
                      switchable roles. Nothing here affects real school records.
                    </p>
                  </div>

                  {sampleError && (
                    <div
                      role="alert"
                      className="rounded-[var(--radius-md)] border border-danger/40 bg-danger-soft px-4 py-3 text-[0.875rem] text-danger"
                    >
                      {sampleError}
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4 items-start">
                    <Field label="School or college" htmlFor="sample-type">
                      <Select
                        id="sample-type"
                        value={institutionType}
                        onChange={(e) => setInstitutionType(e.target.value as "school" | "college")}
                      >
                        <option value="college">College (Semesters)</option>
                        <option value="school">School (Classes)</option>
                      </Select>
                    </Field>
                    <Field
                      label="Workspace name (optional)"
                      htmlFor="sample-workspace-name"
                    >
                      <Input
                        id="sample-workspace-name"
                        value={workspaceName}
                        onChange={(e) => setWorkspaceName(e.target.value)}
                        placeholder={institutionType === "school" ? "Greenfield Public School" : "Riverbend College"}
                      />
                    </Field>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 items-start">
                    <Field
                      label="Your display name"
                      htmlFor="sample-admin-name"
                      hint="Shown inside your sample workspace."
                    >
                      <Input
                        id="sample-admin-name"
                        autoComplete="name"
                        value={adminName}
                        onChange={(e) => setAdminName(e.target.value)}
                      />
                    </Field>
                    <Field
                      label="Email address"
                      htmlFor="sample-email"
                      required
                      hint="Used only to sign back in later."
                    >
                      <Input
                        id="sample-email"
                        type="email"
                        autoComplete="email"
                        value={sampleEmail}
                        onChange={(e) => setSampleEmail(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </Field>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4 items-start">
                    <Field
                      label="Password"
                      htmlFor="sample-password"
                      required
                      hint="At least 12 characters."
                    >
                      <Input
                        id="sample-password"
                        type="password"
                        autoComplete="new-password"
                        value={samplePassword}
                        onChange={(e) => setSamplePassword(e.target.value)}
                      />
                    </Field>
                    <Field
                      label="Confirm password"
                      htmlFor="sample-password-confirm"
                      required
                      hint="Re-enter your password."
                    >
                      <Input
                        id="sample-password-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={sampleConfirm}
                        onChange={(e) => setSampleConfirm(e.target.value)}
                      />
                    </Field>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <Button type="submit" size="lg" disabled={creatingSample}>
                      {creatingSample ? "Setting up workspace..." : "Create sample workspace"}
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                    <Link to="/demo" className={buttonClasses("ghost", "md")}>
                      Or try instant demo
                    </Link>
                  </div>

                  <p className="text-[0.8rem] text-text-subtle flex items-start gap-2 pt-2 m-0">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-accent-text" aria-hidden="true" />
                    <span>
                      Your sample workspace is private to you. Role switching works only inside
                      this example space and cannot access any real school or college.
                    </span>
                  </p>
                </form>
              ) : mode === "invite" ? (
                result ? (
                  <div className="space-y-4 py-4">
                    <CheckCircle2 className="w-9 h-9 text-success" aria-hidden="true" />
                    <h2 className="font-display text-[1.5rem] font-medium text-text">
                      Account activated
                    </h2>
                    <p className="text-[0.92rem] text-text-muted max-w-[46ch]">
                      Welcome, <strong className="text-text">{result.fullName}</strong> (
                      <span className="font-mono text-[0.86rem]">{result.email}</span>). Your
                      assigned role is <strong className="text-text">{result.roles.join(", ")}</strong>
                      {result.institutionName ? ` at ${result.institutionName}` : ""}.
                    </p>
                    {result.mfaRecommended && (
                      <p className="border-l-2 border-warning pl-4 py-1 text-[0.86rem] text-text">
                        Administrator accounts must link an authenticator app on first sign-in for extra protection.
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
                    <div>
                      <h2 className="font-display text-[1.45rem] font-medium text-text">
                        Activate your invitation
                      </h2>
                      <p className="mt-1 text-[0.9rem] text-text-muted leading-relaxed">
                        Paste the private invite code shared by your school or college administrator
                        and choose your own password.
                      </p>
                    </div>
                    {error && (
                      <div
                        role="alert"
                        className="rounded-[var(--radius-md)] border border-danger/40 bg-danger-soft px-4 py-3 text-[0.875rem] text-danger"
                      >
                        {error}
                      </div>
                    )}

                    <Field
                      label="Invitation code"
                      htmlFor="invite-token"
                      required
                      hint="Each invite code works once and expires automatically."
                    >
                      <Input
                        id="invite-token"
                        autoComplete="off"
                        className="font-mono text-[0.86rem]"
                        value={token}
                        onChange={(e) => setToken(e.target.value)}
                        placeholder="Paste invitation code..."
                      />
                    </Field>

                    <Field
                      label="Full name (optional)"
                      htmlFor="invite-name"
                      hint="Leave blank to keep the name entered by your administrator."
                    >
                      <Input
                        id="invite-name"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </Field>

                    <div className="grid sm:grid-cols-2 gap-4 items-start">
                      <Field
                        label="Create password"
                        htmlFor="invite-password"
                        required
                        hint="At least 12 characters."
                      >
                        <Input
                          id="invite-password"
                          type="password"
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                      </Field>
                      <Field
                        label="Confirm password"
                        htmlFor="invite-password-confirm"
                        required
                        hint="Re-enter your password."
                      >
                        <Input
                          id="invite-password-confirm"
                          type="password"
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                      </Field>
                    </div>

                    <Button type="submit" size="lg" disabled={submitting}>
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                      {submitting ? "Activating account..." : "Activate account"}
                    </Button>

                    <p className="text-[0.8rem] text-text-subtle pt-1 m-0">
                      Your school, email, and role are set directly by your administrator&apos;s
                      invitation and cannot be changed here.
                    </p>
                  </form>
                )
              ) : (
                <div className="space-y-5">
                  <div>
                    <h2 className="font-display text-[1.45rem] font-medium text-text">
                      Set up your real school or college
                    </h2>
                    <p className="mt-2 text-[0.94rem] text-text-muted leading-relaxed">
                      Scholia does not send automatic email verification links. To protect real
                      student records from unverified sign-ups, new schools and colleges are set up
                      with a clean, empty workspace after a quick operator review and require
                      authenticator-app protection for administrators.
                    </p>
                  </div>
                  <ol className="list-decimal pl-5 space-y-2 text-[0.9rem] text-text-muted">
                    <li>Send a short onboarding request noting whether you run a school or college.</li>
                    <li>Confirm your administrator identity and privacy setup with the operator.</li>
                    <li>Receive your clean workspace and link an authenticator app on first sign-in.</li>
                    <li>Invite staff, students, and parents with private one-time invite links.</li>
                  </ol>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <Link
                      to="/contact?category=onboarding"
                      className={buttonClasses("primary", "md")}
                    >
                      Request institution setup
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleModeChange("sample")}
                      className={buttonClasses("outline", "md")}
                    >
                      Try a sample workspace first
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-8 pt-5 border-t border-border-subtle flex flex-wrap justify-between gap-3 text-[0.85rem]">
                <Link to="/login" className="text-accent-text hover:underline no-underline font-medium">
                  Already have an account? Sign in
                </Link>
                <Link to="/help#gs-three-paths" className="text-text-muted hover:text-text no-underline">
                  Read the User Guide
                </Link>
              </div>
            </div>

            {/* Right column — adapts cleanly per active onboarding tab */}
            <aside className="lg:col-span-5 min-w-0 lg:border-l lg:border-border-subtle lg:pl-9 space-y-6">
              <div>
                <p className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-accent-text mb-2">
                  No account needed
                </p>
                <h2 className="font-display text-[1.25rem] font-medium text-text">
                  Public interactive demo
                </h2>
                <p className="mt-1.5 text-[0.88rem] text-text-muted leading-relaxed">
                  Click through all six roles instantly inside your browser using fictional data—no
                  email or sign-up required.
                </p>
                <Link to="/demo" className={buttonClasses("outline", "sm", "mt-3")}>
                  Open public demo
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>

              {mode === "sample" ? (
                <div className="pt-5 border-t border-border-subtle">
                  <p className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-text-subtle mb-3">
                    Example roles inside your sample workspace
                  </p>
                  <ul className="divide-y divide-border-subtle text-[0.84rem] m-0 p-0 list-none">
                    {SAMPLE_PERSONAS.map((p) => (
                      <li key={p.role} className="py-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-3 min-w-0">
                        <div className="min-w-0">
                          <p className="font-medium text-text truncate m-0">{p.name}</p>
                          <p className="text-[0.76rem] text-text-subtle font-mono break-all sm:truncate m-0">{p.email}</p>
                        </div>
                        <span className="text-[0.75rem] text-text-muted whitespace-nowrap shrink-0">
                          {p.role}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-[0.76rem] text-text-subtle leading-relaxed m-0">
                    These are fictional display labels, not separate logins or real email inboxes.
                    Sign in using only the email and password you enter on this page, then switch
                    roles inside the top banner.
                  </p>
                </div>
              ) : mode === "invite" ? (
                <div className="pt-5 border-t border-border-subtle space-y-2.5 text-[0.86rem] text-text-muted">
                  <h2 className="font-display text-[1.18rem] font-medium text-text m-0">
                    Where do I get an invite code?
                  </h2>
                  <p className="m-0 leading-relaxed">
                    Your school or college administrator generates a private invitation link inside
                    Users &amp; roles and shares it with you directly. Scholia does not send
                    automated invitation emails.
                  </p>
                  <Link
                    to="/help#ts-invitation-errors"
                    className="inline-flex items-center gap-1 text-accent-text font-medium hover:underline no-underline"
                  >
                    Invitation troubleshooting
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="pt-5 border-t border-border-subtle space-y-2.5 text-[0.86rem] text-text-muted">
                  <h2 className="font-display text-[1.18rem] font-medium text-text m-0">
                    Why review new institutions?
                  </h2>
                  <p className="m-0 leading-relaxed">
                    Manual review keeps real school records protected from unauthorized accounts
                    while Scholia runs without paid email services. All security protections—role
                    access, authenticator MFA, and guardian consent—are included in every tier.
                  </p>
                  <Link
                    to="/help#gs-institution-onboarding"
                    className="inline-flex items-center gap-1 text-accent-text font-medium hover:underline no-underline"
                  >
                    Read onboarding guide
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </aside>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
