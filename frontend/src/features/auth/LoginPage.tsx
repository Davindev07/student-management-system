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

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid institutional email address."),
  password: z.string().min(1, "Enter your password.")
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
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
      await login(values.email, values.password);
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError(
          "Could not reach the authentication server. Start the local TypeScript backend (`npm run dev:ts`) to sign in."
        );
      }
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col">
      <header className="px-5 sm:px-8 h-[var(--nav-height)] flex items-center justify-between border-b border-border-subtle">
        <Link to="/" className="no-underline">
          <BrandMark />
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
        <div className="w-full max-w-[960px] grid md:grid-cols-12 rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-lg)] overflow-hidden">
          <div className="md:col-span-5 bg-[var(--surface-inverted)] text-[var(--text-inverted)] p-8 sm:p-10 flex flex-col justify-between gap-8">
            <div>
              <span className="inline-flex items-center gap-2 text-[0.8125rem] text-[var(--palette-sand)] mb-5">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Protected institution access
              </span>
              <h1 className="font-display text-[clamp(1.9rem,3.2vw,2.45rem)] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--text-inverted)]">
                Sign in to your academic workspace
              </h1>
              <p className="mt-4 text-[0.95rem] text-[var(--text-inverted-muted)] leading-relaxed">
                Access is scoped strictly to your role—Administrator, Principal, HOD, Faculty,
                Student, or Parent / Guardian—using HttpOnly server-verified sessions.
              </p>
            </div>
            <div className="pt-5 border-t border-white/15 text-[0.8125rem] text-[var(--text-inverted-muted)] space-y-1.5">
              <p className="m-0 font-medium text-[var(--text-inverted)]">No public self-registration</p>
              <p className="m-0">
                Accounts are provisioned by your institution administrator. Sample previews on the
                public site never grant real sessions.
              </p>
            </div>
          </div>

          <div className="md:col-span-7 p-8 sm:p-10">
            <h2 className="font-display text-[1.5rem] font-medium">Welcome back</h2>
            <p className="text-[0.9rem] text-text-muted mt-1">
              Enter your institutional credentials to continue.
            </p>

            {sessionExpired && (
              <div
                role="alert"
                className="mt-5 rounded-[var(--radius-md)] border border-warning/40 bg-warning-soft px-4 py-3 text-[0.875rem] text-warning"
              >
                Your session expired. Sign in again to restore your workspace.
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="mt-5 rounded-[var(--radius-md)] border border-danger/40 bg-danger-soft px-4 py-3 text-[0.875rem] text-danger"
              >
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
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

              <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
                <Lock className="w-4 h-4" aria-hidden="true" />
                {isSubmitting ? "Signing in..." : "Sign in"}
              </Button>
            </form>

            <div className="mt-6 pt-5 border-t border-border-subtle flex flex-wrap items-center justify-between gap-3 text-[0.875rem]">
              <Link
                to="/reset-password"
                className="inline-flex items-center gap-1.5 font-medium text-accent-text hover:underline no-underline"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                Have a reset token?
              </Link>
              <Link to="/app" className="text-text-muted hover:text-text no-underline">
                View Phase 1 sample demo
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
