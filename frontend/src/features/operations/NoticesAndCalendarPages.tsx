import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Calendar, Download, Pin } from "lucide-react";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Field, Input, Select, Textarea } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

interface NoticeRow {
  _id: string;
  title: string;
  body: string;
  audienceType: string;
  priority: "normal" | "important";
  pinned: boolean;
  isRead: boolean;
  createdAt: string;
}

export function NoticesPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const isLeadership = Boolean(user?.roles.some((r) => ["administrator", "principal", "hod"].includes(r)));

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<"normal" | "important">("normal");
  const [pinned, setPinned] = useState(false);

  const notices = useQuery({
    queryKey: ["v1", "notices"],
    queryFn: () => apiV1<{ data: NoticeRow[] }>("/notices")
  });

  const publish = useMutation({
    mutationFn: () =>
      apiV1("/notices", {
        method: "POST",
        json: { title, body, audienceType: "institution", priority, pinned, status: "published" }
      }),
    onSuccess: () => {
      setTitle("");
      setBody("");
      setPinned(false);
      queryClient.invalidateQueries({ queryKey: ["v1", "notices"] });
      notify("Notice published.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiV1(`/notices/${id}/read`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["v1", "notices"] })
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Notices
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Audience-scoped institutional announcements with read tracking.
          </p>
        </div>
        <HelpLink topic="principal-notices" />
      </div>

      {isLeadership && (
        <Card>
          <CardHeader><h2 className="font-display text-[1.2rem] font-medium">Publish announcement</h2></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid sm:grid-cols-[1fr_160px] gap-3">
              <Field label="Title" htmlFor="nt-title"><Input id="nt-title" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
              <Field label="Priority" htmlFor="nt-prio">
                <Select id="nt-prio" value={priority} onChange={(e) => setPriority(e.target.value as "normal" | "important")}>
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                </Select>
              </Field>
            </div>
            <Field label="Message" htmlFor="nt-body"><Textarea id="nt-body" value={body} onChange={(e) => setBody(e.target.value)} /></Field>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-[0.875rem] cursor-pointer">
                <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} className="accent-[var(--accent)]" />
                Pin to top
              </label>
              <Button size="sm" disabled={!title || !body || publish.isPending} onClick={() => publish.mutate()}>
                Publish notice
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {notices.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (notices.data?.data.length ?? 0) === 0 ? (
        <Card><EmptyState title="No notices yet" description="Announcements scoped to your institution, role, or cohort appear here." /></Card>
      ) : (
        <Card className="divide-y divide-border-subtle">
          {notices.data!.data.map((n) => (
            <div key={n._id} className="p-5 space-y-1.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-accent shrink-0" aria-label="Unread notice" />
                  )}
                  {n.pinned && <Pin className="w-3.5 h-3.5 text-secondary-text" aria-hidden="true" />}
                  <h2 className={`font-display text-[1.12rem] m-0 ${!n.isRead ? "font-semibold" : "font-medium"}`}>{n.title}</h2>
                  {n.priority === "important" && <StatusBadge tone="secondary">Important</StatusBadge>}
                </div>
                {!n.isRead && (
                  <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n._id)}>Mark read</Button>
                )}
              </div>
              <p className="text-[0.92rem] text-text-muted leading-relaxed m-0">{n.body}</p>
              <p className="font-mono text-[0.75rem] text-text-subtle m-0">
                {n.audienceType} · {new Date(n.createdAt).toLocaleDateString()}
              </p>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

interface CalendarItem {
  id: string;
  date: string;
  title: string;
  kind: string;
}

export function CalendarPage() {
  const events = useQuery({
    queryKey: ["v1", "calendar"],
    queryFn: () => apiV1<{ data: CalendarItem[] }>("/calendar")
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Academic calendar
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Unified view of assessments, assignment deadlines, holidays, and approved leave.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <HelpLink topic="student-consent" />
          <a
            href="/api/v1/calendar/export.ics"
            className="min-h-[40px] px-4 inline-flex items-center gap-2 rounded-[var(--radius-md)] border border-border-strong bg-surface text-text text-[0.875rem] font-medium hover:bg-surface-alt no-underline"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export .ics
          </a>
        </div>
      </div>

      {events.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (events.data?.data.length ?? 0) === 0 ? (
        <Card><EmptyState icon={<Calendar className="w-5 h-5" aria-hidden="true" />} title="No upcoming dates" description="Published assignments, exams, and institutional events will appear here." /></Card>
      ) : (
        <Card className="divide-y divide-border-subtle">
          {events.data!.data.map((ev) => (
            <div key={ev.id} className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium text-text">{ev.title}</p>
                <p className="font-mono text-[0.8rem] text-text-muted tabular-nums mt-0.5">{ev.date}</p>
              </div>
              <StatusBadge tone={ev.kind === "assessment" ? "secondary" : ev.kind === "assignment" ? "info" : "accent"}>
                {ev.kind.replace("_", " ")}
              </StatusBadge>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
