import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { cn } from "../../lib/utils";

export function ThemeToggle({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const nextLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={nextLabel}
      className={cn(
        "min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer",
        "transition-[background-color,color,border-color] duration-[var(--duration-fast)] ease-[var(--ease-out)]",
        inverted
          ? "border-[var(--text-inverted-muted)]/30 text-[var(--text-inverted)] hover:bg-white/10"
          : "border-border bg-surface text-text hover:bg-surface-alt",
        className
      )}
    >
      {theme === "light" ? (
        <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
      ) : (
        <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
      )}
    </button>
  );
}
