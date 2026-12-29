/**
 * User- and institution-scoped workspace personalization storage.
 *
 * Security invariants:
 * - Strictly keyed by `${userId}:${institutionId}` so users sharing a browser never see
 *   each other's favorites, recent records, or saved filters.
 * - Stores ONLY non-sensitive UI shortcut metadata (paths, short labels, filter strings).
 * - Cleared cleanly on logout, identity change, or guardian child switch.
 */

export interface WorkspaceShortcut {
  to: string;
  label: string;
  category?: string;
}

export interface WorkspacePrefs {
  favorites: WorkspaceShortcut[];
  recents: WorkspaceShortcut[];
  savedFilters: Record<string, Record<string, string>>;
  readActionIds: string[];
}

const DEFAULT_PREFS: WorkspacePrefs = {
  favorites: [],
  recents: [],
  savedFilters: {},
  readActionIds: []
};

const KEY_PREFIX = "scholia-ws-prefs:";

function makeKey(userId: string, institutionId: string): string {
  return `${KEY_PREFIX}${institutionId}:${userId}`;
}

export function readWorkspacePrefs(userId?: string, institutionId?: string): WorkspacePrefs {
  if (!userId || !institutionId || typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(makeKey(userId, institutionId));
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<WorkspacePrefs>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites.slice(0, 8) : [],
      recents: Array.isArray(parsed.recents) ? parsed.recents.slice(0, 6) : [],
      savedFilters: parsed.savedFilters && typeof parsed.savedFilters === "object" ? parsed.savedFilters : {},
      readActionIds: Array.isArray(parsed.readActionIds) ? parsed.readActionIds.slice(-100) : []
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function writeWorkspacePrefs(userId: string, institutionId: string, prefs: WorkspacePrefs): void {
  if (!userId || !institutionId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      makeKey(userId, institutionId),
      JSON.stringify({
        favorites: prefs.favorites.slice(0, 8),
        recents: prefs.recents.slice(0, 6),
        savedFilters: prefs.savedFilters,
        readActionIds: prefs.readActionIds.slice(-100)
      })
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearWorkspacePrefsForSession(): void {
  if (typeof window === "undefined") return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(KEY_PREFIX)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}
