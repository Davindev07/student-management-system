import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { studentFormSchema, type StudentFormValues } from "../../types/academic";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Field, Input, Textarea } from "../../components/ui/FormControls";

interface StudentFormProps {
  defaultValues?: StudentFormValues;
  submitLabel: string;
  submitVariant?: "primary" | "warning";
  onSubmit: (values: StudentFormValues) => Promise<void>;
  serverError?: string;
}

const EMPTY_DEFAULTS: StudentFormValues = {
  name: "",
  rollNo: "",
  className: "",
  email: "",
  phone: "",
  dob: "",
  address: ""
};

export function StudentForm({
  defaultValues = EMPTY_DEFAULTS,
  submitLabel,
  submitVariant = "primary",
  onSubmit,
  serverError
}: StudentFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentFormSchema),
    defaultValues
  });

  useEffect(() => {
    reset(defaultValues);
  }, [defaultValues, reset]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-danger/40 bg-danger-soft px-4 py-3 text-[0.9rem] text-danger"
        >
          {serverError}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-5">
        <Field label="Full name" htmlFor="student-name" required error={errors.name?.message}>
          <Input
            id="student-name"
            type="text"
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "student-name-error" : undefined}
            {...register("name")}
          />
        </Field>

        <Field
          label="Roll number"
          htmlFor="student-roll"
          required
          error={errors.rollNo?.message}
        >
          <Input
            id="student-roll"
            type="text"
            className="font-mono tabular-nums"
            placeholder="e.g. SCH-10A-04"
            aria-invalid={Boolean(errors.rollNo)}
            aria-describedby={errors.rollNo ? "student-roll-error" : undefined}
            {...register("rollNo")}
          />
        </Field>

        <Field
          label="Class, section, or batch"
          htmlFor="student-class"
          required
          hint="Supports both school classes and college semester batches."
          error={errors.className?.message}
        >
          <Input
            id="student-class"
            type="text"
            placeholder="e.g. Grade 10 - A or B.Sc CS Sem 3"
            aria-invalid={Boolean(errors.className)}
            aria-describedby={
              errors.className ? "student-class-hint student-class-error" : "student-class-hint"
            }
            {...register("className")}
          />
        </Field>

        <Field label="Email address" htmlFor="student-email" error={errors.email?.message}>
          <Input
            id="student-email"
            type="email"
            autoComplete="email"
            placeholder="name@example.edu"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "student-email-error" : undefined}
            {...register("email")}
          />
        </Field>

        <Field label="Phone number" htmlFor="student-phone" error={errors.phone?.message}>
          <Input
            id="student-phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "student-phone-error" : undefined}
            {...register("phone")}
          />
        </Field>

        <Field label="Date of birth" htmlFor="student-dob" error={errors.dob?.message}>
          <Input
            id="student-dob"
            type="date"
            autoComplete="bday"
            aria-invalid={Boolean(errors.dob)}
            aria-describedby={errors.dob ? "student-dob-error" : undefined}
            {...register("dob")}
          />
        </Field>

        <Field
          label="Address"
          htmlFor="student-address"
          className="sm:col-span-2"
          error={errors.address?.message}
        >
          <Textarea
            id="student-address"
            autoComplete="street-address"
            aria-invalid={Boolean(errors.address)}
            aria-describedby={errors.address ? "student-address-error" : undefined}
            {...register("address")}
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border-subtle">
        <Button type="submit" variant={submitVariant} disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : submitLabel}
        </Button>
        <Link to="/students" className={buttonClasses("outline", "md")}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
