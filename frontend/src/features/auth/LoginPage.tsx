import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { ApiError } from "../../lib/v1Api";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/FormControls";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { Tabs } from "../../components/ui/Tabs";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid institutional email address."),
  password: z.string().min(1, "Enter your password."),
  mfaCode: z.string().trim().optional()
});

type LoginValues = z.infer<typeof loginSchema>;
type PortalTab = "admin" | "leadership" | "faculty" | "student" | "parent";

const PORTAL_COPY: Record<PortalTab, { title: string; note: string }> = {
  admin: {
    title: "Institution Administration",
    note: "Account provisioning, structure, guardian links, and audit oversight. Privileged accounts support TOTP MFA."
  },
  leadership: {
    title: "Principal & Academic Leadership",
    note: "Campus-wide visibility across attendance, assessments, notices, and academic readiness."
  },
  faculty: {
    title: "Faculty & Teaching Staff",
    note: "Period registers, timetables, marks entry, assignments, and assigned cohort announcements."
  },
  student: {
    title: "Student Portal",
    note: "Personal timetable, attendance history, assignments, published results, and notices."
  },
  parent: {
    title: "Parent & Guardian Portal",
    note: "Consent-enforced access to linked children's attendance, published marks, and leave requests."
  }
};

export function LoginPage() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [portal, setPortal] = useState<PortalTab>("faculty");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [serverError, setServerError] = useState("");
  const from = (location.state as { from?: string } | null)?.from || "/platform";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginValues) => {
    setServerError("");
    try {
      const session = await login(values.email, values.password, values.mfaCode || undefined);
      if (session.user.mfaEnrollmentRequired) {
        navigate("/platform/account", { replace: true });
        return;
      }
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "MFA_REQUIRED") {
          setMfaRequired(true);
          setServerError("Enter your 6-digit authenticator code or a one-time recovery code.");
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError(
          "We could not reach the sign-in service right now. Please try again in a moment."
        );
      }
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      <header className="px-5 sm:px-8 h-[var(--nav-height)] flex items-center justify-between border-b border-border-subtle">
        <Link to="/" className="no-underline">
          <BrandMark subtitle="Academic OS" />
        </Link>
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="text-[0.875rem] font-medium text-text-muted hover:text-text no-underline inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Home
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
        <div className="w-full max-w-[1000px] grid md:grid-cols-12 rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-lg)] overflow-hidden">
          <div className="md:col-span-5 bg-[var(--surface-inverted)] text-[var(--text-inverted)] p-8 sm:p-10 flex flex-col justify-between gap-8">
            <div>
              <span className="inline-flex items-center gap-2 text-[0.8125rem] text-[var(--palette-sand)] mb-5">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Scholia Academic OS
              </span>
              <h1 className="font-display text-[clamp(1.85rem,3vw,2.4rem)] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--text-inverted)]">
                {PORTAL_COPY[portal].title}
              </h1>
              <p className="mt-4 text-[0.95rem] text-[var(--text-inverted-muted)] leading-relaxed">
                {PORTAL_COPY[portal].note}
              </p>
            </div>
            <div className="pt-5 border-t border-white/15 text-[0.8125rem] text-[var(--text-inverted-muted)] space-y-1.5">
              <p className="m-0 font-medium text-[var(--text-inverted)]">Server-enforced access</p>
              <p className="m-0">
                Portal tabs tailor this screen only. Actual permissions are strictly verified on
                the server via HttpOnly sessions and optional TOTP MFA.
              </p>
            </div>
          </div>

          <div className="md:col-span-7 p-6 sm:p-9">
            <Tabs<PortalTab>
              ariaLabel="Portal entrance selector"
              value={portal}
              onChange={setPortal}
              className="mb-6"
              options={[
                { id: "admin", label: "Admin" },
                { id: "leadership", label: "Leadership", shortLabel: "Lead" },
                { id: "faculty", label: "Faculty" },
                { id: "student", label: "Student" },
                { id: "parent", label: "Parent" }
              ]}
            />

            <h2 className="font-display text-[1.45rem] font-medium">Sign in</h2>

            {sessionExpired && (
              <div
                role="alert"
                className="mt-4 rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft px-4 py-3 text-[0.875rem] text-warning"
              >
                Your session expired. Sign in again to restore your workspace.
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="mt-4 rounded-[var(--radius-md)] border border-danger/40 bg-danger-soft px-4 py-3 text-[0.875rem] text-danger"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
              <Field label="Email address" htmlFor="login-email" required error={errors.email?.message}>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@institution.edu"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
              </Field>

              <Field label="Password" htmlFor="login-password" required error={errors.password?.message}>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  {...register("password")}
                />
              </Field>

              {mfaRequired && (
                <Field
                  label="Authenticator or recovery code"
                  htmlFor="login-mfa"
                  hint="Enter the 6-digit TOTP code from your authenticator app or one unused recovery code."
                >
                  <Input
                    id="login-mfa"
                    type="text"
                    autoComplete="one-time-code"
                    className="font-mono tracking-[0.08em]"
                    placeholder="123456"
                    {...register("mfaCode")}
                  />
                </Field>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
                <Lock className="w-4 h-4" aria-hidden="true" />
                {isSubmitting ? "Signing in..." : mfaRequired ? "Verify & sign in" : "Sign in"}
              </Button>
            </form>

            <div className="mt-6 pt-5 border-t border-border-subtle flex flex-col gap-3 text-[0.875rem]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link
                  to="/register"
                  className="font-medium text-accent-text hover:underline no-underline"
                >
                  Join with an invitation
                </Link>
                <Link
                  to="/reset-password"
                  className="inline-flex items-center gap-1.5 text-text-muted hover:text-text no-underline"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                  Have a reset token?
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem] text-text-subtle">
                <Link to="/demo" className="hover:text-text no-underline">Try public demo</Link>
                <Link to="/security" className="hover:text-text no-underline">Security</Link>
                <Link to="/privacy" className="hover:text-text no-underline">Privacy</Link>
                <Link to="/help" className="hover:text-text no-underline">Help</Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
