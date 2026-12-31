import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { apiV1, ApiError, type AuthSessionPayload } from "../../lib/v1Api";
import type { PlatformRole } from "../../types/academic";
import { Dialog } from "../ui/Dialog";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";

const DEMO_ROLE_OPTIONS: Array<{ role: PlatformRole; label: string; optionLabel: string }> = [
  { role: "administrator", label: "Administrator", optionLabel: "Administrator" },
  { role: "principal", label: "Principal", optionLabel: "Principal — Dr. Ananya Mehta" },
  { role: "hod", label: "HOD", optionLabel: "HOD — Rohan Shah" },
  { role: "teacher", label: "Faculty", optionLabel: "Faculty — Priya Desai" },
  { role: "student", label: "Student", optionLabel: "Student — Aarav Joshi" },
  { role: "parent", label: "Parent", optionLabel: "Parent — Rajesh Joshi" }
];

export function SandboxBanner() {
  const { user, institution, applySession, logout } = useAuth();
  const { playCue } = usePreferences();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [switching, setSwitching] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"reset" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);

  const isSandbox = Boolean(institution?.isSandbox && user);
  const isPermanentDemoSwitcher = Boolean(
    !institution?.isSandbox &&
      institution?.code === "DEMO-ACADEMY" &&
      user?.canSwitchDemoRoles &&
      !user?.mfaEnrollmentRequired
  );

  if (!isSandbox && !isPermanentDemoSwitcher) return null;
  if (!user || !institution) return null;

  const activeRole = user.roles[0] ?? "administrator";
  const isImpersonating = Boolean(user.impersonatedBy);
  const expiryLabel =
    isSandbox && institution.sandboxExpiresAt
      ? new Date(institution.sandboxExpiresAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric"
        })
      : null;

  const handleRoleSwitch = async (nextRole: PlatformRole) => {
    if (nextRole === activeRole && !(nextRole === "administrator" && isImpersonating)) return;
    if (switching) return;
    setSwitching(true);
    try {
      const payload = await apiV1<AuthSessionPayload>("/sandbox/switch-role", {
        method: "POST",
        json: { role: nextRole }
      });
      applySession(payload);
      playCue(nextRole === "administrator" && isImpersonating ? "confirm" : "toggle");
      const roleLabel = DEMO_ROLE_OPTIONS.find((opt) => opt.role === nextRole)?.label ?? nextRole;
      notify(
        nextRole === "administrator" && isImpersonating
          ? "Returned to Demo Administrator."
          : `Viewing as ${payload.user.fullName} (${roleLabel}).`,
        "info"
      );
      navigate("/platform");
    } catch (err) {
      notify(
        err instanceof ApiError ? err.message : "Could not switch workspace role.",
        "error"
      );
    } finally {
      setSwitching(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    try {
      await apiV1("/sandbox/reset", { method: "POST" });
      await queryClient.invalidateQueries();
      notify("Sample workspace records restored to the initial synthetic dataset.", "success");
      setConfirmAction(null);
      navigate("/platform");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Could not reset sample workspace.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await apiV1("/sandbox", { method: "DELETE" });
      await logout();
      notify("Sample workspace deleted.", "info");
      navigate("/");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Could not delete sample workspace.", "error");
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  };

  return (
    <>
      <div
        role="region"
        aria-label={isSandbox ? "Sample workspace controls" : "Demo Academy role switcher"}
        className={
          isPermanentDemoSwitcher
            ? isImpersonating
              ? "border-b border-warning/35 bg-warning-soft/55 px-4 sm:px-6 lg:px-8 py-2"
              : "border-b border-border bg-surface-alt/70 px-4 sm:px-6 lg:px-8 py-2"
            : "border-b border-warning/30 bg-warning-soft/55 px-4 sm:px-6 lg:px-8 py-2"
        }
      >
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[0.81rem]">
          <p className="m-0 text-text min-w-0">
            {isSandbox ? (
              <>
                <strong className="font-medium">Sample workspace</strong>
                <span className="text-text-muted">
                  {" "}· Fictional data only
                  {expiryLabel ? ` · Expires ${expiryLabel}` : ""}
                </span>
              </>
            ) : isImpersonating ? (
              <>
                <strong className="font-medium">Viewing as {user.fullName}</strong>
                <span className="text-text-muted">
                  {" "}· Real {DEMO_ROLE_OPTIONS.find((o) => o.role === activeRole)?.label ?? activeRole} permissions
                </span>
              </>
            ) : (
              <>
                <strong className="font-medium">Demo Academy</strong>
                <span className="text-text-muted"> · Permanent synthetic dataset</span>
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
            <label className="inline-flex items-center gap-1.5 text-text-muted w-full sm:w-auto min-w-0">
              <span className="sr-only">
                {isSandbox ? "Switch sample workspace role" : "Switch Demo Academy role"}
              </span>
              <span className="hidden sm:inline text-[0.78rem] shrink-0">View as</span>
              <select
                value={activeRole}
                disabled={switching}
                aria-label={isSandbox ? "Switch sample workspace role" : "Switch Demo Academy role"}
                onChange={(e) => void handleRoleSwitch(e.target.value as PlatformRole)}
                className="min-h-[36px] w-full sm:w-auto min-w-0 max-w-full rounded-[var(--radius-sm)] border border-border bg-surface px-2.5 py-0.5 text-[0.8rem] font-medium text-text cursor-pointer disabled:opacity-60"
              >
                {DEMO_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.role} value={opt.role}>
                    {opt.optionLabel}
                  </option>
                ))}
              </select>
            </label>

            {isPermanentDemoSwitcher && isImpersonating && (
              <button
                type="button"
                disabled={switching}
                onClick={() => void handleRoleSwitch("administrator")}
                className="min-h-[36px] w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 rounded-[var(--radius-sm)] border border-transparent bg-accent text-accent-foreground text-[0.79rem] font-medium hover:bg-accent-hover cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Return to Administrator</span>
              </button>
            )}

            {isSandbox && (
              <>
                <button
                  type="button"
                  aria-label="Reset sample workspace data"
                  title="Reset sample data"
                  onClick={() => setConfirmAction("reset")}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center gap-1 px-2.5 rounded-[var(--radius-sm)] border border-border bg-surface text-text-muted hover:text-text hover:bg-surface-alt cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset data</span>
                </button>

                <button
                  type="button"
                  aria-label="Delete sample workspace"
                  title="Delete sample workspace"
                  onClick={() => setConfirmAction("delete")}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center gap-1 px-2.5 rounded-[var(--radius-sm)] border border-danger/35 bg-surface text-danger hover:bg-danger-soft cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {isSandbox && (
        <Dialog
          open={confirmAction !== null}
          onClose={() => !busy && setConfirmAction(null)}
          title={
            confirmAction === "reset"
              ? "Reset sample academic records?"
              : "Delete this sample workspace?"
          }
          description={
            confirmAction === "reset"
              ? "All edits made inside this sandbox will be replaced with the fresh synthetic dataset. Your six sample personas remain available."
              : "This permanently deletes only your isolated sample sandbox and signs you out. Real institutions are never affected."
          }
          footer={
            <>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmAction(null)}>
                Cancel
              </Button>
              <Button
                variant={confirmAction === "delete" ? "danger" : "primary"}
                size="sm"
                disabled={busy}
                onClick={() => void (confirmAction === "delete" ? handleDelete() : handleReset())}
              >
                {busy
                  ? "Working..."
                  : confirmAction === "delete"
                    ? "Delete workspace"
                    : "Reset records"}
              </Button>
            </>
          }
        >
          <p className="text-[0.88rem] text-text-muted m-0">
            Workspace code: <span className="font-mono text-text">{institution.code}</span>
          </p>
        </Dialog>
      )}
    </>
  );
}
