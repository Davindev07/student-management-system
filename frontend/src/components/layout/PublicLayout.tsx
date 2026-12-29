import type { ReactNode } from "react";
import { LandingNavbar } from "../../features/landing/LandingNavbar";
import { PublicFooter } from "./PublicFooter";

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>
      <LandingNavbar />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
