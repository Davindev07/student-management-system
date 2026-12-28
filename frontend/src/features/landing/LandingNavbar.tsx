import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { BrandMark } from "../../components/ui/BrandMark";
import { buttonClasses } from "../../components/ui/Button";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { cn } from "../../lib/utils";

const NAV_ITEMS = [
  { href: "#ecosystem", label: "Ecosystem" },
  { href: "#workspaces", label: "Workspaces" },
  { href: "#operations", label: "Operations" },
  { href: "#families", label: "Families" }
];

export function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleBtnRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-[background-color,border-color,box-shadow] duration-[var(--duration-base)] ease-[var(--ease-out)] border-b",
        scrolled
          ? "bg-bg/95 backdrop-blur-sm border-border shadow-[var(--shadow-sm)]"
          : "bg-bg/85 border-transparent"
      )}
    >
      <div className="mx-auto max-w-[var(--container-max)] px-4 sm:px-6 lg:px-8 h-[var(--nav-height)] flex items-center justify-between gap-3">
        <Link to="/" className="no-underline shrink-0" aria-label="Scholia home">
          <BrandMark />
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-0.5 lg:gap-1">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-2.5 lg:px-3.5 py-2 rounded-[var(--radius-md)] text-[0.9rem] lg:text-[0.9375rem] font-medium text-text-muted hover:text-text hover:bg-surface-alt/70 no-underline transition-[background-color,color] duration-[var(--duration-fast)] whitespace-nowrap"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <Link
            to="/login"
            className={buttonClasses("primary", "sm", "hidden sm:inline-flex whitespace-nowrap px-3 lg:px-3.5")}
          >
            Sign in
          </Link>
          <button
            ref={toggleBtnRef}
            type="button"
            className="md:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-text cursor-pointer"
            aria-expanded={menuOpen}
            aria-controls="mobile-landing-nav"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Scroll-linked hairline indicator (CSS Scroll-Driven Animation) */}
      <div
        aria-hidden="true"
        className="scroll-progress-bar h-[2px] w-full bg-secondary origin-left scale-x-0"
      />

      {menuOpen && (
        <nav
          id="mobile-landing-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-border bg-surface px-5 py-4 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="px-3 py-2.5 rounded-[var(--radius-md)] text-[1rem] font-medium text-text hover:bg-surface-alt no-underline"
            >
              {item.label}
            </a>
          ))}
          <Link
            to="/students"
            onClick={() => setMenuOpen(false)}
            className="px-3 py-2.5 rounded-[var(--radius-md)] text-[1rem] font-medium text-text-muted hover:text-text hover:bg-surface-alt no-underline"
          >
            Student directory
          </Link>
          <Link
            to="/app"
            onClick={() => setMenuOpen(false)}
            className="px-3 py-2.5 rounded-[var(--radius-md)] text-[1rem] font-medium text-text-muted hover:text-text hover:bg-surface-alt no-underline"
          >
            Sample preview
          </Link>
          <Link
            to="/login"
            onClick={() => setMenuOpen(false)}
            className={buttonClasses("primary", "md", "mt-2 w-full")}
          >
            Sign in
          </Link>
        </nav>
      )}
    </header>
  );
}
