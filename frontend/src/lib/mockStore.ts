import type { Student, StudentFormValues } from "../types/academic";

const STORAGE_KEY = "scholia-synthetic-students-v1";

/**
 * Fictional synthetic records strictly for local preview mode when no local
 * backend daemon is running or VITE_USE_MOCK_API=true. Never represents real
 * production Atlas data.
 */
export const INITIAL_SYNTHETIC_STUDENTS: Student[] = [
  {
    _id: "507f1f77bcf86cd799439001",
    name: "Aarav Menon",
    rollNo: "SCH-10A-04",
    className: "Grade 10 - A",
    email: "aarav.menon@example.edu",
    phone: "+91 90000 00104",
    dob: "2010-04-12",
    address: "14 Banyan Lane, Bengaluru (Sample)",
    createdAt: "2026-12-20T09:00:00.000Z"
  },
  {
    _id: "507f1f77bcf86cd799439002",
    name: "Meera Menon",
    rollNo: "SCH-07B-11",
    className: "Grade 7 - B",
    email: "meera.menon@example.edu",
    phone: "+91 90000 00111",
    dob: "2013-08-27",
    address: "14 Banyan Lane, Bengaluru (Sample)",
    createdAt: "2026-12-21T10:30:00.000Z"
  },
  {
    _id: "507f1f77bcf86cd799439003",
    name: "Rohan Deshmukh",
    rollNo: "COL-CS3-018",
    className: "B.Sc CS · Sem 3 · Batch A",
    email: "rohan.deshmukh@example.edu",
    phone: "+91 90000 00218",
    dob: "2006-02-09",
    address: "28 Riverfront Road, Pune (Sample)",
    createdAt: "2026-12-22T11:15:00.000Z"
  },
  {
    _id: "507f1f77bcf86cd799439004",
    name: "Priya Subramanian",
    rollNo: "COL-EC5-007",
    className: "B.Tech ECE · Sem 5 · Batch B",
    email: "priya.subramanian@example.edu",
    phone: "+91 90000 00307",
    dob: "2005-11-19",
    address: "7 Cedar Court, Chennai (Sample)",
    createdAt: "2026-12-23T08:45:00.000Z"
  },
  {
    _id: "507f1f77bcf86cd799439005",
    name: "Kabir Kulkarni",
    rollNo: "SCH-12S-09",
    className: "Grade 12 - Science",
    email: "kabir.kulkarni@example.edu",
    phone: "+91 90000 00409",
    dob: "2008-06-03",
    address: "42 Oakridge Terrace, Hyderabad (Sample)",
    createdAt: "2026-12-25T14:20:00.000Z"
  },
  {
    _id: "507f1f77bcf86cd799439006",
    name: "Sana Sheikh",
    rollNo: "COL-BA1-022",
    className: "B.A. Economics · Sem 1",
    email: "sana.sheikh@example.edu",
    phone: "+91 90000 00522",
    dob: "2007-09-14",
    address: "9 Willow Crescent, Kochi (Sample)",
    createdAt: "2026-12-27T12:00:00.000Z"
  }
];

function readStore(): Student[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...INITIAL_SYNTHETIC_STUDENTS];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...INITIAL_SYNTHETIC_STUDENTS];
  } catch {
    return [...INITIAL_SYNTHETIC_STUDENTS];
  }
}

function writeStore(students: Student[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(students));
  } catch {
    // Ignore storage quota errors in restricted browser contexts
  }
}

export function listMockStudents(): Student[] {
  return readStore().sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export function getMockStudent(id: string): Student | null {
  return readStore().find((s) => s._id === id) ?? null;
}

export function createMockStudent(input: StudentFormValues): Student {
  const existing = readStore();
  const suffix = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, "0");
  const created: Student = {
    _id: `507f1f77bcf86cd799${suffix}`,
    ...input,
    createdAt: new Date().toISOString()
  };
  writeStore([created, ...existing]);
  return created;
}

export function updateMockStudent(id: string, input: StudentFormValues): Student | null {
  const existing = readStore();
  let updatedRecord: Student | null = null;
  const next = existing.map((item) => {
    if (item._id !== id) return item;
    updatedRecord = { ...item, ...input };
    return updatedRecord;
  });
  if (updatedRecord) {
    writeStore(next);
  }
  return updatedRecord;
}

export function deleteMockStudent(id: string): boolean {
  const existing = readStore();
  const next = existing.filter((item) => item._id !== id);
  if (next.length === existing.length) return false;
  writeStore(next);
  return true;
}

export function resetMockStudents(): Student[] {
  writeStore([...INITIAL_SYNTHETIC_STUDENTS]);
  return [...INITIAL_SYNTHETIC_STUDENTS];
}
