import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import { isSensitiveMessage, usePreferences } from "../../context/PreferencesContext";
import { cn } from "../../lib/utils";

type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const { playCue } = usePreferences();

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = "info") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      if (!isSensitiveMessage(message)) {
        playCue(tone === "success" ? "confirm" : tone === "error" ? "error" : "notice");
      }
      window.setTimeout(() => dismiss(id), 4200);
    },
    [dismiss, playCue]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-[calc(100vw-2rem)] w-[360px] pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={cn(
              "toast-enter pointer-events-auto flex items-start gap-2.5 rounded-[var(--radius-md)] border px-4 py-3 shadow-[var(--shadow-md)] text-[0.875rem] bg-surface text-text",
              toast.tone === "success" && "border-success/40",
              toast.tone === "error" && "border-danger/45",
              toast.tone === "info" && "border-border"
            )}
          >
            {toast.tone === "success" && (
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" aria-hidden="true" />
            )}
            {toast.tone === "error" && (
              <AlertCircle className="w-4 h-4 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            )}
            {toast.tone === "info" && (
              <Info className="w-4 h-4 text-info shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-text-muted hover:text-text cursor-pointer p-0.5 rounded"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
