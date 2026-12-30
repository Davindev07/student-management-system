import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Bell, CheckCheck, FileSpreadsheet, ShieldAlert, X } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { usePreferences } from "../../context/PreferencesContext";
import { readWorkspacePrefs, writeWorkspacePrefs } from "../../lib/workspacePrefs";
import { StatusBadge } from "./Surface";

interface ActionItem {
  id: string;
  category: "security" | "marks" | "leave" | "assignment" | "notice";
  title: string;
  detail: string;
  href: string;
  priority: "high" | "normal";
  createdAt: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: "All",
  security: "Security",
  marks: "Marks",
  leave: "Leave",
  assignment: "Work",
  notice: "Notices"
};

export function ActionCenterMenu() {
  const { user, institution } = useAuth();
  const { playCue } = usePreferences();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<string>("all");
  const scopeKey = `${institution?.id ?? ""}:${user?.id ?? ""}`;
  const [readOverride, setReadOverride] = useState<{ scope: string; ids: string[] } | null>(null);
  const readIds =
    readOverride && readOverride.scope === scopeKey
      ? readOverride.ids
      : readWorkspacePrefs(user?.id, institution?.id).readActionIds;
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const query = useQuery({
    queryKey: ["v1", "workspace", "action-center", user?.id],
    queryFn: () => apiV1<{ items: ActionItem[]; count: number }>("/workspace/action-center"),
    enabled: Boolean(user),
    staleTime: 60_000,
    refetchOnWindowFocus: false
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  const items = query.data?.items ?? [];
  const unreadCount = items.filter((item) => !readIds.includes(item.id)).length;
  const filtered = category === "all" ? items : items.filter((i) => i.category === category);

  const persistRead = (nextIds: string[]) => {
    setReadOverride({ scope: scopeKey, ids: nextIds });
    if (!user?.id || !institution?.id) return;
    const prefs = readWorkspacePrefs(user.id, institution.id);
    writeWorkspacePrefs(user.id, institution.id, { ...prefs, readActionIds: nextIds });
  };

  const handleMarkAllRead = () => {
    const merged = Array.from(new Set([...readIds, ...items.map((i) => i.id)]));
    persistRead(merged);
    playCue("confirm");
  };

  const handleOpenItem = (item: ActionItem) => {
    if (!readIds.includes(item.id)) {
      persistRead([...readIds, item.id]);
    }
    setOpen(false);
    navigate(item.href);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            playCue(next ? "notice" : "toggle");
            return next;
          });
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unreadCount > 0 ? `Action Center (${unreadCount} unread)` : "Action Center"}
        className="relative min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-text hover:bg-surface-alt cursor-pointer transition-colors"
      >
        <Bell className="w-4 h-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-secondary text-white text-[0.68rem] font-semibold flex items-center justify-center tabular-nums"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Scholia Action Center"
          className="popover-enter origin-top-right absolute right-0 mt-2 w-[min(360px,calc(100vw-2rem))] rounded-[var(--radius-xl)] border border-border bg-surface shadow-[var(--shadow-lg)] z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[0.95rem] font-semibold text-text m-0">Action Center</h2>
              <p className="text-[0.75rem] text-text-subtle m-0">
                {unreadCount > 0 ? `${unreadCount} unread` : "All caught up"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="min-h-[32px] px-2 inline-flex items-center gap-1 rounded-[var(--radius-sm)] text-[0.75rem] font-medium text-accent-text hover:bg-accent-soft cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Mark read
                </button>
              )}
              <button
                type="button"
                aria-label="Close Action Center"
                onClick={() => setOpen(false)}
                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-[var(--radius-sm)] text-text-muted hover:bg-surface-alt cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="px-3 py-2 border-b border-border-subtle flex gap-1 overflow-x-auto">
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (category !== key) playCue("toggle");
                  setCategory(key);
                }}
                className={`px-2.5 py-1 rounded-[var(--radius-pill)] text-[0.74rem] font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  category === key
                    ? "bg-accent-soft text-accent-text"
                    : "text-text-muted hover:bg-surface-alt"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-[340px] overflow-y-auto divide-y divide-border-subtle">
            {query.isLoading ? (
              <p className="p-5 text-[0.85rem] text-text-muted m-0">Loading your queue...</p>
            ) : query.isError ? (
              <p className="p-5 text-[0.85rem] text-danger m-0">Could not load Action Center items.</p>
            ) : filtered.length === 0 ? (
              <p className="p-5 text-[0.85rem] text-text-muted m-0">
                No actionable items in this view.
              </p>
            ) : (
              filtered.map((item) => {
                const isRead = readIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenItem(item)}
                    className={`w-full text-left px-4 py-3 hover:bg-surface-alt/60 cursor-pointer transition-colors flex items-start gap-2.5 ${
                      isRead ? "opacity-75" : ""
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {item.category === "security" ? (
                        <ShieldAlert className="w-4 h-4 text-warning" aria-hidden="true" />
                      ) : item.category === "marks" ? (
                        <FileSpreadsheet className="w-4 h-4 text-accent-text" aria-hidden="true" />
                      ) : (
                        <Bell className="w-4 h-4 text-secondary-text" aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={`text-[0.85rem] text-text truncate ${isRead ? "font-normal" : "font-semibold"}`}>
                          {item.title}
                        </span>
                        {item.priority === "high" && <StatusBadge tone="warning">Priority</StatusBadge>}
                      </span>
                      <span className="block text-[0.78rem] text-text-muted mt-0.5">{item.detail}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
