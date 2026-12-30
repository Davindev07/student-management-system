export interface Student {
  _id: string;
  name: string;
  rollNo: string;
  className: string;
  email: string;
  phone: string;
  address: string;
  dob: string;
  createdAt?: string;
}

export interface StudentFormValues {
  name: string;
  rollNo: string;
  className: string;
  email: string;
  phone: string;
  dob: string;
  address: string;
}

export type InstitutionType = "school" | "college";

export type PlatformRole =
  | "administrator"
  | "principal"
  | "hod"
  | "teacher"
  | "student"
  | "parent";

export interface RoleDefinition {
  id: PlatformRole;
  label: string;
  shortLabel: string;
  scopeSummary: string;
  primaryTasks: string[];
}

export const PLATFORM_ROLES: RoleDefinition[] = [
  {
    id: "administrator",
    label: "Administrator",
    shortLabel: "Admin",
    scopeSummary: "Institution structure, academic years, user accounts, and system configuration.",
    primaryTasks: [
      "Configure school or college hierarchy",
      "Manage enrollment rosters and guardian links",
      "Oversee audit logs and data retention policies"
    ]
  },
  {
    id: "principal",
    label: "Principal / Director",
    shortLabel: "Principal",
    scopeSummary: "Campus-wide visibility across attendance trends, academic progress, and approvals.",
    primaryTasks: [
      "Review daily institutional attendance summaries",
      "Approve academic calendars and official circulars",
      "Monitor department or grade-level readiness"
    ]
  },
  {
    id: "hod",
    label: "HOD / Academic Coordinator",
    shortLabel: "HOD",
    scopeSummary: "Department or stage oversight connecting faculty schedules, syllabi, and assessments.",
    primaryTasks: [
      "Coordinate subject allocations across batches or sections",
      "Verify faculty attendance and internal mark submissions",
      "Escalate follow-ups before parent communication"
    ]
  },
  {
    id: "teacher",
    label: "Teacher / Faculty",
    shortLabel: "Teacher",
    scopeSummary: "Daily period registers, assignments, grade entry, and classroom notices.",
    primaryTasks: [
      "Take class or lecture attendance in seconds",
      "Publish assignments with clear submission deadlines",
      "Record assessment scores and student remarks"
    ]
  },
  {
    id: "student",
    label: "Student",
    shortLabel: "Student",
    scopeSummary: "Personal timetable, enrolled subjects, attendance record, assignments, and results.",
    primaryTasks: [
      "Track upcoming classes and due assignments",
      "Review attendance history by subject",
      "View published grades and school notices"
    ]
  },
  {
    id: "parent",
    label: "Parent / Guardian",
    shortLabel: "Parent",
    scopeSummary: "Access-controlled view of linked children's attendance, marks, notices, and school dialogue.",
    primaryTasks: [
      "Switch smoothly between linked children",
      "Check attendance alerts and upcoming exams",
      "Read official notices and message class coordinators"
    ]
  }
];
