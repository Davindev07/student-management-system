import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { BrandMark } from "../../components/ui/BrandMark";
import { buttonClasses } from "../../components/ui/Button";
import { SoundControlsPopover } from "../../components/ui/SoundControlsPopover";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { cn } from "../../lib/utils";

const NAV_ITEMS = [
  { to: "/#ecosystem", label: "Platform", hash: "#ecosystem" },
  { to: "/#workspaces", label: "Workspaces", hash: "#workspaces" },
  { to: "/help", label: "User guide" },
  { to: "/pricing", label: "Pricing" },
  { to: "/security", label: "Security" },
  { to: "/contact", label: "Contact" }
];

export function LandingNavbar() {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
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
        "sticky top-0 z-40 header-frosted transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)] border-b",
        scrolled ? "border-border shadow-[var(--shadow-sm)]" : "border-border-subtle/50"
      )}
    >
      <div className="mx-auto max-w-[var(--container-max)] px-4 sm:px-6 lg:px-8 h-[var(--nav-height)] flex items-center justify-between gap-3">
        <Link to="/" className="no-underline shrink-0" aria-label="Scholia home">
          <BrandMark />
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const isActive = !item.hash && pathname === item.to;
            const classes = cn(
              "px-3 py-1.5 rounded-[var(--radius-sm)] text-[0.875rem] font-medium no-underline transition-[background-color,color] duration-[var(--duration-fast)] whitespace-nowrap",
              isActive
                ? "text-accent-text bg-accent-soft/80"
                : "text-text-muted hover:text-text hover:bg-surface-alt/70"
            );
            return item.hash && pathname === "/" ? (
              <a key={item.label} href={item.hash} className={classes}>
                {item.label}
              </a>
            ) : (
              <Link key={item.label} to={item.to} className={classes}>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <SoundControlsPopover />
          <ThemeToggle />
          <Link
            to="/demo"
            className={buttonClasses("ghost", "sm", "hidden sm:inline-flex whitespace-nowrap px-3")}
          >
            Live demo
          </Link>
          <Link
            to="/login"
            className={buttonClasses("primary", "sm", "hidden sm:inline-flex whitespace-nowrap px-3.5")}
          >
            Sign in
          </Link>
          <button
            ref={toggleBtnRef}
            type="button"
            className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-text cursor-pointer"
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
          className="popover-enter lg:hidden border-t border-border bg-surface px-5 py-4 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) =>
            item.hash && pathname === "/" ? (
              <a
                key={item.label}
                href={item.hash}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2.5 rounded-[var(--radius-md)] text-[1rem] font-medium text-text hover:bg-surface-alt no-underline"
              >
                {item.label}
              </a>
            ) : (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2.5 rounded-[var(--radius-md)] text-[1rem] font-medium text-text hover:bg-surface-alt no-underline"
              >
                {item.label}
              </Link>
            )
          )}
          <Link
            to="/developer"
            onClick={() => setMenuOpen(false)}
            className="px-3 py-2.5 rounded-[var(--radius-md)] text-[1rem] font-medium text-text-muted hover:bg-surface-alt no-underline"
          >
            Creator
          </Link>
          <Link
            to="/demo"
            onClick={() => setMenuOpen(false)}
            className="px-3 py-2.5 rounded-[var(--radius-md)] text-[1rem] font-medium text-text hover:bg-surface-alt no-underline"
          >
            Interactive demo
          </Link>
          <Link
            to="/register"
            onClick={() => setMenuOpen(false)}
            className="px-3 py-2.5 rounded-[var(--radius-md)] text-[1rem] font-medium text-text-muted hover:bg-surface-alt no-underline"
          >
            Get started &amp; sample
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
