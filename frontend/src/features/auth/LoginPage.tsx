import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { ArrowLeft, Eye, EyeOff, Lock } from "lucide-react";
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
    note: "Manage school structure, accounts, guardian consent, and campus oversight."
  },
  leadership: {
    title: "Principal & Academic Leadership",
    note: "Campus-wide visibility across attendance, published results, notices, and readiness."
  },
  faculty: {
    title: "Faculty & Teaching Staff",
    note: "Daily attendance registers, timetables, marks entry, assignments, and notices."
  },
  student: {
    title: "Student Portal",
    note: "Personal timetable, attendance history, assignments, published results, and notices."
  },
  parent: {
    title: "Parent & Guardian Portal",
    note: "Consent-protected access to your linked child's attendance, published marks, and leave requests."
  }
};

export function LoginPage() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [portal, setPortal] = useState<PortalTab>("faculty");
  const [showPassword, setShowPassword] = useState(false);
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
    <div data-sound-sensitive="true" className="min-h-screen bg-bg text-text flex flex-col">
      <header className="px-4 sm:px-8 h-[var(--nav-height)] flex items-center justify-between gap-2 border-b border-border-subtle">
        <Link to="/" className="no-underline shrink-0">
          <BrandMark subtitle="Academic OS" />
        </Link>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <Link
            to="/help"
            className="text-[0.85rem] font-medium text-text-muted hover:text-text no-underline px-1.5"
          >
            Help
          </Link>
          <Link
            to="/"
            className="text-[0.85rem] font-medium text-text-muted hover:text-text no-underline hidden sm:inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Home
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-start md:items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-[1000px] grid md:grid-cols-12 rounded-[var(--radius-lg)] border border-border bg-surface shadow-[var(--shadow-lg)] overflow-hidden">
          {/* Compact header band on mobile so the sign-in form sits high above the fold */}
          <div className="md:col-span-5 bg-[var(--surface-inverted)] text-[var(--text-inverted)] px-5 py-5 sm:p-8 md:p-10 flex flex-col justify-between gap-4 md:gap-8">
            <div>
              <h1 className="font-display text-[clamp(1.45rem,3vw,2.35rem)] font-medium leading-[1.12] tracking-[-0.02em] text-[var(--text-inverted)] m-0">
                {PORTAL_COPY[portal].title}
              </h1>
              <p className="mt-2 md:mt-3 text-[0.88rem] md:text-[0.94rem] text-[var(--text-inverted-muted)] leading-relaxed m-0">
                {PORTAL_COPY[portal].note}
              </p>
            </div>
            <div className="hidden md:block pt-5 border-t border-white/15 text-[0.8125rem] text-[var(--text-inverted-muted)] space-y-1.5">
              <p className="m-0 font-medium text-[var(--text-inverted)]">Protected access</p>
              <p className="m-0">
                Choosing a tab above only updates this welcome message. Your actual workspace and
                permissions are always checked securely after you sign in.
              </p>
            </div>
          </div>

          <div className="md:col-span-7 p-5 sm:p-8 md:p-9 min-w-0">
            <div className="mb-5">
              <Tabs<PortalTab>
                ariaLabel="Portal entrance selector"
                value={portal}
                onChange={setPortal}
                silent
                className="w-full flex flex-wrap justify-start gap-1"
                options={[
                  { id: "admin", label: "Admin" },
                  { id: "leadership", label: "Leadership", shortLabel: "Lead" },
                  { id: "faculty", label: "Faculty" },
                  { id: "student", label: "Student" },
                  { id: "parent", label: "Parent" }
                ]}
              />
            </div>

            <h2 className="font-display text-[1.45rem] font-medium m-0">Sign in</h2>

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

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 space-y-4">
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
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    aria-invalid={Boolean(errors.password)}
                    className="pr-11"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    data-sound="off"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[var(--radius-sm)] text-text-muted hover:text-text hover:bg-surface-alt cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </Field>

              {mfaRequired && (
                <Field
                  label="Authenticator or recovery code"
                  htmlFor="login-mfa"
                  hint="Enter the 6-digit code from your authenticator app or one unused recovery code."
                >
                  <Input
                    id="login-mfa"
                    type="text"
                    inputMode="text"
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
                  className="text-text-muted hover:text-text no-underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.8rem] text-text-subtle">
                <Link to="/demo" className="hover:text-text no-underline">Explore demo</Link>
                <Link to="/register?mode=sample" className="hover:text-text no-underline">Sample workspace</Link>
                <Link to="/help#shared-password" className="hover:text-text no-underline">Sign-in help</Link>
                <Link to="/security" className="hover:text-text no-underline">Security</Link>
                <Link to="/privacy" className="hover:text-text no-underline">Privacy</Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
