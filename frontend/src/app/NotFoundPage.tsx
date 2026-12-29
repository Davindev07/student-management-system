import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "../components/ui/BrandMark";
import { buttonClasses } from "../components/ui/Button";

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-bg text-text flex flex-col items-center justify-center p-6 text-center">
      <BrandMark className="mb-8" />
      <h1 className="font-display text-[clamp(2rem,4vw,3rem)] font-medium tracking-[-0.025em]">
        Page not found
      </h1>
      <p className="mt-3 text-[1rem] text-text-muted max-w-[44ch] leading-relaxed">
        The link you followed does not exist in this workspace. Return to the public overview or
        open the student directory.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/" className={buttonClasses("primary", "md")}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to home
        </Link>
        <Link to="/students" className={buttonClasses("outline", "md")}>
          Open students
        </Link>
      </div>
    </div>
  );
}
