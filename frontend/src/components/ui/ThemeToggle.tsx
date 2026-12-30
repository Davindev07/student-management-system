import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { usePreferences } from "../../context/PreferencesContext";
import { cn } from "../../lib/utils";

export function ThemeToggle({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const { playCue } = usePreferences();
  const nextLabel = theme === "light" ? "Switch to dark theme" : "Switch to light theme";

  const handleToggle = () => {
    toggleTheme();
    playCue("toggle");
  };

  return (
    <button
      type="button"
      data-sound="custom"
      onClick={handleToggle}
      aria-label={nextLabel}
      className={cn(
        "min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer",
        "transition-[background-color,color,border-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out)] active:scale-[0.96]",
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
