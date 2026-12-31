import { Link } from "react-router-dom";
import { HelpCircle } from "lucide-react";
import { cn } from "../../lib/utils";

/**
 * Quiet, consistent contextual help trigger linking directly to the matching
 * section of the integrated Scholia User Guide (/help).
 */
export function HelpLink({
  topic,
  label = "Guide",
  className
}: {
  topic: string;
  label?: string;
  className?: string;
}) {
  return (
    <Link
      to={`/help#${topic}`}
      className={cn(
        "inline-flex items-center gap-1.5 min-h-[34px] px-2.5 rounded-[var(--radius-sm)] text-[0.82rem] font-medium text-text-muted hover:text-accent-text hover:bg-surface-alt no-underline transition-colors shrink-0",
        className
      )}
    >
      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}
