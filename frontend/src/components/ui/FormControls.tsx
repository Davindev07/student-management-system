import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes
} from "react";
import { cn } from "../../lib/utils";

interface FieldProps {
  label: string;
  htmlFor: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  className,
  children
}: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-[0.875rem] font-medium text-text">
        {label}
        {required && (
          <span className="text-secondary-text ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {hint && (
        <p id={`${htmlFor}-hint`} className="text-[0.8125rem] text-text-muted leading-snug">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="text-[0.8125rem] text-danger font-medium">
          {error}
        </p>
      )}
    </div>
  );
}

const CONTROL_BASE =
  "w-full min-h-[42px] px-3.5 py-2 rounded-[var(--radius-md)] border border-border-strong bg-surface text-text text-[0.9375rem] placeholder:text-text-subtle transition-[border-color,background-color] duration-[var(--duration-fast)] ease-[var(--ease-out)] aria-[invalid=true]:border-danger disabled:opacity-60 disabled:cursor-not-allowed";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(CONTROL_BASE, className)} {...props} />
  )
);
Input.displayName = "Input";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(CONTROL_BASE, "min-h-[96px] py-2.5 resize-y leading-relaxed", className)}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn(CONTROL_BASE, "pr-8 cursor-pointer", className)} {...props}>
      {children}
    </select>
  )
);
Select.displayName = "Select";
