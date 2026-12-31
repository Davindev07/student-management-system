import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiV1 } from "../../lib/v1Api";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/Button";
import { Field, Input, Select } from "../../components/ui/FormControls";
import { Card, CardContent, CardHeader, StatusBadge } from "../../components/ui/Surface";
import { HelpLink } from "../../components/ui/HelpLink";
import { EmptyState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";

const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function fmtTime(minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}:${m}`;
}

interface TimetableRow {
  _id: string;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  room?: string;
  slotType: string;
  status: string;
  groupId?: { label: string; code: string };
  subjectId?: { name: string; code: string };
  facultyId?: { fullName: string };
}

export function TimetablePage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const canManage = Boolean(user?.roles.includes("administrator"));

  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [room, setRoom] = useState("Room 204");
  const [groupId, setGroupId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [facultyId, setFacultyId] = useState("");

  const entries = useQuery({
    queryKey: ["v1", "timetable"],
    queryFn: () => apiV1<{ data: TimetableRow[] }>("/timetable")
  });

  const overview = useQuery({
    queryKey: ["v1", "academics", "overview"],
    queryFn: () =>
      apiV1<{
        years: Array<{ _id: string }>;
        groups: Array<{ _id: string; label: string }>;
        subjects: Array<{ _id: string; name: string; code: string }>;
      }>("/academics/overview"),
    enabled: canManage
  });

  const faculty = useQuery({
    queryKey: ["v1", "faculty"],
    queryFn: () => apiV1<{ data: Array<{ _id: string; fullName: string }> }>("/faculty"),
    enabled: canManage
  });

  const addEntry = useMutation({
    mutationFn: () => {
      const [sh, sm] = startTime.split(":").map(Number);
      const [eh, em] = endTime.split(":").map(Number);
      return apiV1("/timetable", {
        method: "POST",
        json: {
          academicYearId: overview.data?.years[0]?._id,
          groupId: groupId || overview.data?.groups[0]?._id,
          subjectId: subjectId || overview.data?.subjects[0]?._id,
          facultyId: facultyId || faculty.data?.data[0]?._id,
          dayOfWeek,
          startMinutes: sh * 60 + sm,
          endMinutes: eh * 60 + em,
          room,
          effectiveFrom: "2026-06-01"
        }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "timetable"] });
      notify("Schedule slot added.", "success");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const cancelSlot = useMutation({
    mutationFn: (id: string) => apiV1(`/timetable/${id}/cancel`, { method: "PATCH" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["v1", "timetable"] });
      notify("Slot cancelled.", "info");
    },
    onError: (err: Error) => notify(err.message, "error")
  });

  const grouped = DAYS.slice(1).map((dayName, idx) => ({
    day: dayName,
    num: idx + 1,
    slots: (entries.data?.data ?? []).filter((e) => e.dayOfWeek === idx + 1)
  })).filter((d) => d.slots.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em]">
            Timetable
          </h1>
          <p className="text-[0.95rem] text-text-muted mt-1">
            Weekly class and lecture schedules with automatic teacher, group, and room conflict checks.
          </p>
        </div>
        <HelpLink topic="admin-timetable" />
      </div>

      {canManage && (
        <Card>
          <CardHeader><h2 className="font-display text-[1.2rem] font-medium">Add schedule slot</h2></CardHeader>
          <CardContent className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <Field label="Day" htmlFor="tt-day">
              <Select id="tt-day" value={dayOfWeek} onChange={(e) => setDayOfWeek(Number(e.target.value))}>
                {DAYS.slice(1).map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
              </Select>
            </Field>
            <Field label="Start" htmlFor="tt-start">
              <Input id="tt-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </Field>
            <Field label="End" htmlFor="tt-end">
              <Input id="tt-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </Field>
            <Field label="Room" htmlFor="tt-room">
              <Input id="tt-room" value={room} onChange={(e) => setRoom(e.target.value)} />
            </Field>
            <Field label="Group" htmlFor="tt-grp">
              <Select id="tt-grp" value={groupId} onChange={(e) => setGroupId(e.target.value)}>
                {(overview.data?.groups ?? []).map((g) => <option key={g._id} value={g._id}>{g.label}</option>)}
              </Select>
            </Field>
            <Field label="Subject" htmlFor="tt-subj">
              <Select id="tt-subj" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {(overview.data?.subjects ?? []).map((s) => <option key={s._id} value={s._id}>{s.code} — {s.name}</option>)}
              </Select>
            </Field>
            <Field label="Faculty" htmlFor="tt-fac">
              <Select id="tt-fac" value={facultyId} onChange={(e) => setFacultyId(e.target.value)}>
                {(faculty.data?.data ?? []).map((f) => <option key={f._id} value={f._id}>{f.fullName}</option>)}
              </Select>
            </Field>
            <Button onClick={() => addEntry.mutate()} disabled={addEntry.isPending}>
              Schedule slot
            </Button>
          </CardContent>
        </Card>
      )}

      {entries.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : grouped.length === 0 ? (
        <Card><EmptyState title="No schedule entries yet" description="Scheduled periods and lectures will appear here by weekday." /></Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {grouped.map((day) => (
            <Card key={day.num}>
              <CardHeader>
                <h2 className="font-display text-[1.15rem] font-medium">{day.day}</h2>
                <StatusBadge tone="neutral">{day.slots.length}</StatusBadge>
              </CardHeader>
              <CardContent className="divide-y divide-border-subtle py-1">
                {day.slots.map((slot) => (
                  <div key={slot._id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[0.78rem] text-accent-text tabular-nums">
                        {fmtTime(slot.startMinutes)} – {fmtTime(slot.endMinutes)}
                        {slot.room ? ` · ${slot.room}` : ""}
                      </p>
                      <p className="font-medium text-text mt-0.5">{slot.subjectId?.name ?? "Session"}</p>
                      <p className="text-[0.82rem] text-text-muted">
                        {slot.groupId?.label} · {slot.facultyId?.fullName}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {slot.status === "cancelled" && <StatusBadge tone="danger">cancelled</StatusBadge>}
                      {canManage && slot.status === "active" && (
                        <Button variant="ghost" size="sm" onClick={() => cancelSlot.mutate(slot._id)}>Cancel</Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
