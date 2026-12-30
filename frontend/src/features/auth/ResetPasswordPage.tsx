import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { ApiError, apiV1 } from "../../lib/v1Api";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/FormControls";
import { ThemeToggle } from "../../components/ui/ThemeToggle";

const resetSchema = z
  .object({
    token: z.string().trim().min(20, "Paste the full single-use recovery token."),
    newPassword: z.string().min(10, "Choose a password with at least 10 characters.").max(128),
    confirmPassword: z.string()
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match."
  });

type ResetValues = z.infer<typeof resetSchema>;

export function ResetPasswordPage() {
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<ResetValues>({ resolver: zodResolver(resetSchema) });

  const onSubmit = async (values: ResetValues) => {
    setServerError("");
    try {
      await apiV1("/auth/reset-password", {
        method: "POST",
        json: { token: values.token, newPassword: values.newPassword }
      });
      setDone(true);
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : "Could not complete password reset. Check connection."
      );
    }
  };

  return (
    <div data-sound-sensitive="true" className="min-h-screen bg-bg text-text flex flex-col">
      <header className="px-5 sm:px-8 h-[var(--nav-height)] flex items-center justify-between border-b border-border-subtle">
        <Link to="/" className="no-underline">
          <BrandMark />
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-[var(--radius-xl)] border border-border bg-surface p-7 sm:p-8 shadow-[var(--shadow-md)]">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-text-muted hover:text-text no-underline mb-4"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to sign in
          </Link>

          <h1 className="font-display text-[1.75rem] font-medium leading-tight">
            Reset password
          </h1>
          <p className="text-[0.9rem] text-text-muted mt-1.5 leading-relaxed">
            Enter the short-lived single-use recovery token provided privately by your institution
            administrator.
          </p>

          {done ? (
            <div className="mt-6 rounded-[var(--radius-lg)] border border-success/40 bg-success-soft p-5 space-y-3">
              <div className="flex items-center gap-2 text-success font-medium">
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                Password updated
              </div>
              <p className="text-[0.9rem] text-text leading-relaxed">
                All previous sessions have been revoked. You can now sign in with your new password.
              </p>
              <Link to="/login" className="inline-flex font-medium text-accent-text hover:underline no-underline">
                Go to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
              {serverError && (
                <div role="alert" className="rounded-[var(--radius-md)] border border-danger/40 bg-danger-soft px-4 py-3 text-[0.875rem] text-danger">
                  {serverError}
                </div>
              )}

              <Field label="Single-use recovery token" htmlFor="reset-token" required error={errors.token?.message}>
                <Input id="reset-token" className="font-mono text-[0.85rem]" {...register("token")} />
              </Field>
              <Field label="New password" htmlFor="reset-new-pw" required hint="Minimum 10 characters." error={errors.newPassword?.message}>
                <Input id="reset-new-pw" type="password" autoComplete="new-password" {...register("newPassword")} />
              </Field>
              <Field label="Confirm new password" htmlFor="reset-confirm-pw" required error={errors.confirmPassword?.message}>
                <Input id="reset-confirm-pw" type="password" autoComplete="new-password" {...register("confirmPassword")} />
              </Field>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                {isSubmitting ? "Updating..." : "Set new password"}
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
