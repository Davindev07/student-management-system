import { cn } from "../../lib/utils";

interface BrandMarkProps {
  className?: string;
  inverted?: boolean;
  showWordmark?: boolean;
  subtitle?: string;
}

/**
 * Original provisional geometric brand emblem for Scholia.
 * Depicts an open academic ledger / courtyard fold with a terracotta marker dot.
 * Name is provisional pending owner approval (documented in docs/DESIGN.md).
 */
export function BrandMark({
  className,
  inverted = false,
  showWordmark = true,
  subtitle
}: BrandMarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={inverted ? "var(--palette-ivory)" : "var(--accent)"}
        />
        <path
          d="M8.5 9.5C11 9.5 13.7 10.1 16 11.4C18.3 10.1 21 9.5 23.5 9.5V22.5C21 22.5 18.3 23.1 16 24.4C13.7 23.1 11 22.5 8.5 22.5V9.5Z"
          stroke={inverted ? "var(--palette-forest)" : "var(--accent-foreground)"}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M16 11.4V24.4"
          stroke={inverted ? "var(--palette-bronze)" : "var(--palette-sand)"}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="21.5" cy="14" r="2" fill="var(--secondary)" />
      </svg>
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              "font-display text-[1.22rem] font-semibold tracking-[-0.02em]",
              inverted ? "text-[var(--text-inverted)]" : "text-text"
            )}
          >
            Scholia
          </span>
          {subtitle && (
            <span
              className={cn(
                "text-[0.68rem] tracking-[0.01em] mt-0.5",
                inverted ? "text-[var(--text-inverted-muted)]" : "text-text-muted"
              )}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
