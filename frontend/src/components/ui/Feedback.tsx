import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "./Button";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden="true" />;
}

export function EmptyState({
  title,
  description,
  action,
  icon
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-12 h-12 rounded-full bg-surface-alt text-text-muted flex items-center justify-center mb-4">
        {icon ?? <Inbox className="w-5 h-5" aria-hidden="true" />}
      </div>
      <h3 className="font-display text-[1.15rem] font-semibold text-text">{title}</h3>
      <p className="text-[0.9375rem] text-text-muted max-w-[44ch] mt-1.5 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description,
  onRetry,
  secondaryAction
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
  secondaryAction?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="rounded-[var(--radius-lg)] border border-danger/30 bg-danger-soft/60 p-5 flex flex-col sm:flex-row sm:items-start gap-4"
    >
      <div className="w-10 h-10 shrink-0 rounded-full bg-danger-soft text-danger flex items-center justify-center">
        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="text-[1rem] font-semibold text-text">{title}</h3>
        <p className="text-[0.9rem] text-text-muted mt-1 leading-relaxed">{description}</p>
        {(onRetry || secondaryAction) && (
          <div className="mt-4 flex flex-wrap gap-2.5">
            {onRetry && (
              <Button variant="outline" size="sm" onClick={onRetry}>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry connection
              </Button>
            )}
            {secondaryAction}
          </div>
        )}
      </div>
    </div>
  );
}

interface BoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Only log error name/message in dev; never dump user state
    if (import.meta.env.DEV) {
      console.error("UI ErrorBoundary caught error:", error.message, info.componentStack);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-bg text-text flex items-center justify-center p-6">
          <div className="max-w-md w-full">
            <ErrorState
              title="Something went wrong while rendering"
              description="Reload the page to restore the workspace. If this continues, return to the home page."
              onRetry={() => window.location.reload()}
            />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
