import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { buttonClasses } from "../../components/ui/Button";

export function UnauthorizedPage() {
  return (
    <div className="max-w-lg mx-auto py-16 px-4 text-center space-y-4">
      <div className="w-12 h-12 mx-auto rounded-full bg-danger-soft text-danger flex items-center justify-center">
        <ShieldAlert className="w-6 h-6" aria-hidden="true" />
      </div>
      <h1 className="font-display text-[2rem] font-medium">Access restricted</h1>
      <p className="text-[0.95rem] text-text-muted leading-relaxed">
        Your current role does not have permission to open this area. Contact your institution
        administrator if you believe your access needs updating.
      </p>
      <div className="pt-2 flex flex-wrap justify-center gap-3">
        <Link to="/platform" className={buttonClasses("primary", "md")}>
          Return to workspace
        </Link>
        <Link to="/login" className={buttonClasses("outline", "md")}>
          Switch account
        </Link>
      </div>
    </div>
  );
}
