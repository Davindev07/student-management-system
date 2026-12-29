import { z } from "zod";

export const studentSchema = z.object({
  _id: z.string(),
  name: z.string(),
  rollNo: z.string(),
  className: z.string(),
  email: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
  dob: z.string().optional().default(""),
  createdAt: z.string().optional()
});

export const studentFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the student's full name.").max(120),
  rollNo: z.string().trim().min(1, "Enter a roll number or student ID.").max(40),
  className: z.string().trim().min(1, "Enter a class, section, or batch.").max(80),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .or(z.literal("")),
  phone: z.string().trim().max(30),
  dob: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date.")
    .or(z.literal("")),
  address: z.string().trim().max(300)
});

export type Student = z.infer<typeof studentSchema>;
export type StudentFormValues = z.infer<typeof studentFormSchema>;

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
