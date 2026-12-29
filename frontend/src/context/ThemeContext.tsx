import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (next: ThemeMode | "system") => void;
  preference: ThemeMode | "system";
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const STORAGE_KEY = "color-scheme";

function getSystemTheme(): ThemeMode {
  if (typeof window === "undefined" || !window.matchMedia) return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredPreference(): ThemeMode | "system" {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (value === "light" || value === "dark") return value;
    return "system";
  } catch {
    return "system";
  }
}

function applyThemeToDocument(preference: ThemeMode | "system", resolved: ThemeMode): void {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", preference === "system" ? "light dark" : preference);
  }
  document.documentElement.setAttribute("data-theme", resolved);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemeMode | "system">(() => readStoredPreference());
  const [systemTheme, setSystemTheme] = useState<ThemeMode>(() => getSystemTheme());

  const resolvedTheme: ThemeMode = preference === "system" ? systemTheme : preference;

  useEffect(() => {
    applyThemeToDocument(preference, resolvedTheme);
  }, [preference, resolvedTheme]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setPreference(readStoredPreference());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = (next: ThemeMode | "system") => {
    setPreference(next);
    try {
      if (next === "system") {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, next);
      }
    } catch {
      // Ignore restricted storage errors
    }
  };

  // Follows Modern Web Guidance two-state toggle semantics:
  // If toggling returns to current system preference, remove override cleanly.
  const toggleTheme = () => {
    const target: ThemeMode = resolvedTheme === "light" ? "dark" : "light";
    setTheme(target === getSystemTheme() ? "system" : target);
  };

  return (
    <ThemeContext.Provider value={{ theme: resolvedTheme, toggleTheme, setTheme, preference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
