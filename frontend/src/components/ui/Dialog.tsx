import { useEffect, useId, useRef, type ReactNode } from "react";
import { usePreferences } from "../../context/PreferencesContext";
import { X } from "lucide-react";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  silent?: boolean;
}

/**
 * Accessible modal dialog built on the native HTML <dialog> element with
 * showModal() so focus trapping, inert background, and Escape handling are
 * provided natively by the browser (Modern Web Guidance pattern).
 */
export function Dialog({ open, onClose, title, description, children, footer, silent = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const wasOpenRef = useRef(false);
  const { playCue } = usePreferences();
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      if (!silent && !wasOpenRef.current) playCue("notice");
    } else if (!open && dialog.open) {
      dialog.close();
      if (!silent && wasOpenRef.current) playCue("toggle");
    }
    wasOpenRef.current = open;
  }, [open, playCue, silent]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) {
          onClose();
        }
      }}
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <h2 id={titleId} className="font-display text-[1.25rem] font-semibold leading-snug">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="text-[0.9375rem] text-text-muted mt-1 leading-relaxed">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-[var(--radius-md)] text-text-muted hover:bg-surface-alt hover:text-text cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div>{children}</div>
        {footer && (
          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5">{footer}</div>
        )}
      </div>
    </dialog>
  );
}
