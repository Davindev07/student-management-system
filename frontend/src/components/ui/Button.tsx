import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "warning";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-foreground border border-transparent hover:bg-accent-hover",
  secondary:
    "bg-secondary text-[var(--secondary-foreground)] border border-transparent hover:opacity-90",
  outline:
    "bg-transparent text-text border border-border-strong hover:bg-surface-alt",
  ghost:
    "bg-transparent text-text-muted border border-transparent hover:bg-surface-alt hover:text-text",
  danger:
    "bg-danger-soft text-danger border border-transparent hover:opacity-85",
  warning:
    "bg-warning-soft text-warning border border-transparent hover:opacity-85"
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3.5 text-[0.875rem] rounded-[var(--radius-md)]",
  md: "min-h-[42px] px-4.5 text-[0.9375rem] rounded-[var(--radius-md)]",
  lg: "min-h-[48px] px-6 text-[1rem] rounded-[var(--radius-md)]"
};

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string
): string {
  return cn(
    "inline-flex items-center justify-center gap-2 font-medium cursor-pointer no-underline",
    "transition-[background-color,color,border-color,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)]",
    "active:scale-[0.985] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:scale-100",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", className, type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={buttonClasses(variant, size, className)}
      {...props}
    />
  )
);
Button.displayName = "Button";
