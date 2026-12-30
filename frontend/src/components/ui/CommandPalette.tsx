import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, BookOpen, GraduationCap, Search, Users } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { usePreferences } from "../../context/PreferencesContext";
import { Dialog } from "./Dialog";
import { Input } from "./FormControls";

interface SearchResults {
  students: Array<{ _id: string; fullName: string; rollNo: string; classLabel: string }>;
  groups: Array<{ _id: string; label: string; code: string; kind: string }>;
  subjects: Array<{ _id: string; name: string; code: string }>;
  notices: Array<{ _id: string; title: string; priority: string }>;
}

const EMPTY_RESULTS: SearchResults = { students: [], groups: [], subjects: [], notices: [] };

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { playCue } = usePreferences();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || query.trim().length < 2) {
      return;
    }
    let active = true;
    const handle = window.setTimeout(() => {
      setLoading(true);
      apiV1<SearchResults>(`/search?q=${encodeURIComponent(query.trim())}`)
        .then((res) => {
          if (active) setResults(res);
        })
        .catch(() => {
          if (active) setResults(EMPTY_RESULTS);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(handle);
    };
  }, [open, query]);

  const activeResults = query.trim().length < 2 ? EMPTY_RESULTS : results;
  const total =
    activeResults.students.length +
    activeResults.groups.length +
    activeResults.subjects.length +
    activeResults.notices.length;

  const go = (path: string) => {
    playCue("toggle");
    onClose();
    setQuery("");
    navigate(path);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Search Scholia"
      description="Permission-aware search across records you are authorized to access."
    >
      <div className="space-y-4">
        <div className="relative">
          <label htmlFor="cmd-search-input" className="visually-hidden">
            Search academic records
          </label>
          <Search className="w-4 h-4 text-text-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <Input
            id="cmd-search-input"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a name, roll number, subject, or notice..."
            className="pl-10"
          />
        </div>

        {loading && <p className="text-[0.85rem] text-text-muted">Searching...</p>}

        {!loading && query.trim().length >= 2 && total === 0 && (
          <p className="text-[0.875rem] text-text-muted py-4 text-center">
            No authorized matches found for "{query}".
          </p>
        )}

        <div className="max-h-[300px] overflow-y-auto space-y-3">
          {activeResults.students.length > 0 && (
            <div>
              <p className="text-[0.75rem] font-medium text-text-subtle mb-1">Students</p>
              <ul className="space-y-1 list-none p-0 m-0">
                {activeResults.students.map((st) => (
                  <li key={st._id}>
                    <button
                      type="button"
                      onClick={() => go(`/platform/students/${st._id}`)}
                      className="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-md)] hover:bg-surface-alt cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <GraduationCap className="w-4 h-4 text-accent-text shrink-0" aria-hidden="true" />
                        <span className="font-medium truncate">{st.fullName}</span>
                      </span>
                      <span className="font-mono text-[0.75rem] text-text-muted shrink-0">{st.rollNo}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeResults.groups.length > 0 && (
            <div>
              <p className="text-[0.75rem] font-medium text-text-subtle mb-1">Academic groups</p>
              <ul className="space-y-1 list-none p-0 m-0">
                {activeResults.groups.map((g) => (
                  <li key={g._id}>
                    <button
                      type="button"
                      onClick={() => go("/platform/academics")}
                      className="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-md)] hover:bg-surface-alt cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Users className="w-4 h-4 text-accent-text shrink-0" aria-hidden="true" />
                        <span className="truncate">{g.label}</span>
                      </span>
                      <span className="font-mono text-[0.75rem] text-text-muted">{g.code}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeResults.subjects.length > 0 && (
            <div>
              <p className="text-[0.75rem] font-medium text-text-subtle mb-1">Subjects</p>
              <ul className="space-y-1 list-none p-0 m-0">
                {activeResults.subjects.map((s) => (
                  <li key={s._id}>
                    <button
                      type="button"
                      onClick={() => go("/platform/academics")}
                      className="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-md)] hover:bg-surface-alt cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <BookOpen className="w-4 h-4 text-accent-text shrink-0" aria-hidden="true" />
                        <span className="truncate">{s.name}</span>
                      </span>
                      <span className="font-mono text-[0.75rem] text-text-muted">{s.code}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeResults.notices.length > 0 && (
            <div>
              <p className="text-[0.75rem] font-medium text-text-subtle mb-1">Notices</p>
              <ul className="space-y-1 list-none p-0 m-0">
                {activeResults.notices.map((n) => (
                  <li key={n._id}>
                    <button
                      type="button"
                      onClick={() => go("/platform/notices")}
                      className="w-full text-left flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] hover:bg-surface-alt cursor-pointer"
                    >
                      <Bell className="w-4 h-4 text-secondary-text shrink-0" aria-hidden="true" />
                      <span className="truncate">{n.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
