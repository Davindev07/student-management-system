import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { apiV1, ApiError, type AuthSessionPayload } from "../../lib/v1Api";
import type { PlatformRole } from "../../types/academic";
import { Dialog } from "../ui/Dialog";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";

const SANDBOX_ROLE_OPTIONS: Array<{ role: PlatformRole; label: string; persona: string }> = [
  { role: "administrator", label: "Administrator", persona: "Scholia Demo Administrator" },
  { role: "principal", label: "Principal / Director", persona: "Dr. Ananya Mehta" },
  { role: "hod", label: "HOD / Supervisor", persona: "Rohan Shah" },
  { role: "teacher", label: "Teacher / Faculty", persona: "Priya Desai" },
  { role: "student", label: "Student", persona: "Aarav Joshi" },
  { role: "parent", label: "Parent / Guardian", persona: "Rajesh Joshi" }
];

export function SandboxBanner() {
  const { user, institution, applySession, logout } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [switching, setSwitching] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"reset" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);

  if (!institution?.isSandbox || !user) return null;

  const activeRole = user.roles[0] ?? "administrator";
  const expiryLabel = institution.sandboxExpiresAt
    ? new Date(institution.sandboxExpiresAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
      })
    : null;

  const handleRoleSwitch = async (nextRole: PlatformRole) => {
    if (nextRole === activeRole || switching) return;
    setSwitching(true);
    try {
      const payload = await apiV1<AuthSessionPayload>("/sandbox/switch-role", {
        method: "POST",
        json: { role: nextRole }
      });
      applySession(payload);
      const roleLabel = SANDBOX_ROLE_OPTIONS.find((opt) => opt.role === nextRole)?.label ?? nextRole;
      notify(`Switched to ${payload.user.fullName} (${roleLabel}).`, "info");
      navigate("/platform");
    } catch (err) {
      notify(
        err instanceof ApiError ? err.message : "Could not switch sandbox role.",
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
        aria-label="Sample workspace controls"
        className="border-b border-warning/30 bg-warning-soft/55 px-4 sm:px-6 lg:px-8 py-2"
      >
        <div className="max-w-[1160px] mx-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[0.81rem]">
          <p className="m-0 text-text min-w-0">
            <strong className="font-medium">Sample workspace</strong>
            <span className="text-text-muted">
              {" "}· Fictional data only
              {expiryLabel ? ` · Expires ${expiryLabel}` : ""}
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-text-muted min-w-0">
              <span className="sr-only">Switch sandbox role</span>
              <span className="hidden sm:inline text-[0.78rem]">View as</span>
              <select
                value={activeRole}
                disabled={switching}
                aria-label="Switch sample workspace role"
                onChange={(e) => void handleRoleSwitch(e.target.value as PlatformRole)}
                className="min-h-[36px] max-w-[190px] sm:max-w-none rounded-[var(--radius-sm)] border border-border bg-surface px-2 py-0.5 text-[0.8rem] font-medium text-text cursor-pointer disabled:opacity-60"
              >
                {SANDBOX_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.role} value={opt.role}>
                    {opt.label} — {opt.persona}
                  </option>
                ))}
              </select>
            </label>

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
          </div>
        </div>
      </div>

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
    </>
  );
}
