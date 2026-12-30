import { useRef, type KeyboardEvent } from "react";
import { usePreferences } from "../../context/PreferencesContext";
import { cn } from "../../lib/utils";

export interface TabOption<T extends string> {
  id: T;
  label: string;
  shortLabel?: string;
}

interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
  className?: string;
  variant?: "pill" | "underline";
  silent?: boolean;
}

/**
 * Keyboard-accessible tablist supporting ArrowLeft, ArrowRight, Home, and End
 * navigation per WAI-ARIA Authoring Practices.
 */
export function Tabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
  variant = "pill",
  silent = false
}: TabsProps<T>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { playCue } = usePreferences();

  const selectTab = (nextId: T) => {
    if (nextId === value) return;
    if (!silent) playCue("toggle");
    onChange(nextId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % options.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + options.length) % options.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = options.length - 1;

    if (nextIndex >= 0) {
      event.preventDefault();
      const target = options[nextIndex];
      selectTab(target.id);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        variant === "pill"
          ? "inline-flex flex-wrap gap-1.5 rounded-[var(--radius-lg)] bg-surface-alt p-1 border border-border-subtle"
          : "flex flex-wrap gap-1 border-b border-border",
        className
      )}
    >
      {options.map((option, index) => {
        const selected = option.id === value;
        return (
          <button
            key={option.id}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            role="tab"
            type="button"
            id={`tab-${option.id}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => selectTab(option.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "min-h-[38px] px-3.5 text-[0.875rem] font-medium cursor-pointer transition-[background-color,color,border-color] duration-[var(--duration-fast)] ease-[var(--ease-out)]",
              variant === "pill"
                ? selected
                  ? "rounded-[var(--radius-md)] bg-accent text-accent-foreground shadow-[var(--shadow-sm)]"
                  : "rounded-[var(--radius-md)] text-text-muted hover:text-text hover:bg-surface/70"
                : selected
                  ? "border-b-2 border-accent text-text -mb-px"
                  : "border-b-2 border-transparent text-text-muted hover:text-text"
            )}
          >
            {option.shortLabel ? (
              <>
                <span className="sm:hidden">{option.shortLabel}</span>
                <span className="hidden sm:inline">{option.label}</span>
              </>
            ) : (
              option.label
            )}
          </button>
        );
      })}
    </div>
  );
}
