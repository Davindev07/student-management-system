import mongoose, { Schema, type Model, type Types } from "mongoose";

function modelFor<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema);
}

/* ==========================================================================
   1. Attendance Register (School homeroom / period & College lecture / batch)
   ========================================================================== */
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export interface IAttendanceEntry {
  studentId: Types.ObjectId;
  status: AttendanceStatus;
  remark?: string;
}

export interface IAttendanceSession {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  groupId: Types.ObjectId;
  subjectId?: Types.ObjectId;
  recordedByUserId: Types.ObjectId;
  date: string; // YYYY-MM-DD in institution timezone
  periodLabel: string; // e.g. "Daily", "Period 1", "Lecture 10:00"
  status: "draft" | "submitted" | "locked" | "cancelled";
  entries: IAttendanceEntry[];
  correctionNote?: string;
  reviewedByUserId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceSessionSchema = new Schema<IAttendanceSession>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: "AcademicYear", required: true },
    groupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup", required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject" },
    recordedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    periodLabel: { type: String, required: true, trim: true, maxlength: 40, default: "Daily" },
    status: {
      type: String,
      enum: ["draft", "submitted", "locked", "cancelled"],
      default: "draft"
    },
    entries: [
      {
        _id: false,
        studentId: { type: Schema.Types.ObjectId, ref: "StudentProfile", required: true },
        status: { type: String, enum: ["present", "absent", "late", "excused"], required: true },
        remark: { type: String, trim: true, maxlength: 200 }
      }
    ],
    correctionNote: { type: String, trim: true, maxlength: 300 },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true, versionKey: false }
);
attendanceSessionSchema.index(
  { institutionId: 1, groupId: 1, subjectId: 1, date: 1, periodLabel: 1 },
  { unique: true }
);
attendanceSessionSchema.index({ institutionId: 1, "entries.studentId": 1, date: -1 });

/* ==========================================================================
   2. Timetable & Academic Scheduling
   ========================================================================== */
export interface ITimetableEntry {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  groupId: Types.ObjectId;
  subjectId: Types.ObjectId;
  facultyId: Types.ObjectId;
  teacherUserId?: Types.ObjectId;
  dayOfWeek: number; // 1 = Monday .. 7 = Sunday
  startMinutes: number; // Minutes from midnight (0..1439)
  endMinutes: number;
  room?: string;
  slotType: "class" | "lab" | "break";
  effectiveFrom: string;
  effectiveTo?: string;
  status: "active" | "cancelled";
  createdAt: Date;
  updatedAt: Date;
}

const timetableEntrySchema = new Schema<ITimetableEntry>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: "AcademicYear", required: true },
    groupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup", required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    facultyId: { type: Schema.Types.ObjectId, ref: "FacultyProfile", required: true },
    teacherUserId: { type: Schema.Types.ObjectId, ref: "User" },
    dayOfWeek: { type: Number, required: true, min: 1, max: 7 },
    startMinutes: { type: Number, required: true, min: 0, max: 1439 },
    endMinutes: { type: Number, required: true, min: 1, max: 1440 },
    room: { type: String, trim: true, maxlength: 40 },
    slotType: { type: String, enum: ["class", "lab", "break"], default: "class" },
    effectiveFrom: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    effectiveTo: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: { type: String, enum: ["active", "cancelled"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
timetableEntrySchema.index({ institutionId: 1, groupId: 1, dayOfWeek: 1, startMinutes: 1 });
timetableEntrySchema.index({ institutionId: 1, facultyId: 1, dayOfWeek: 1, startMinutes: 1 });

/* ==========================================================================
   3. Examinations, Assessments & Marks Approval Workflow
   ========================================================================== */
export type AssessmentStatus = "draft" | "submitted" | "returned" | "approved" | "published";

export interface IMarkEntry {
  studentId: Types.ObjectId;
  marksObtained?: number;
  attendanceState: "present" | "absent" | "not_assessed";
  remark?: string;
}

export interface IAssessmentCorrection {
  correctedByUserId: Types.ObjectId;
  reason: string;
  previousRowCount: number;
  newRowCount: number;
  correctedAt: Date;
}

export interface IAssessment {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  groupId: Types.ObjectId;
  subjectId: Types.ObjectId;
  createdByUserId: Types.ObjectId;
  title: string;
  assessmentType: "term" | "internal" | "practical" | "semester";
  date: string;
  maxMarks: number;
  passingMarks: number;
  status: AssessmentStatus;
  marks: IMarkEntry[];
  correctionHistory: IAssessmentCorrection[];
  reviewComment?: string;
  reviewedByUserId?: Types.ObjectId;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const assessmentSchema = new Schema<IAssessment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: "AcademicYear", required: true },
    groupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup", required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    assessmentType: {
      type: String,
      enum: ["term", "internal", "practical", "semester"],
      required: true
    },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    maxMarks: { type: Number, required: true, min: 1, max: 1000 },
    passingMarks: { type: Number, required: true, min: 0, max: 1000 },
    status: {
      type: String,
      enum: ["draft", "submitted", "returned", "approved", "published"],
      default: "draft"
    },
    marks: [
      {
        _id: false,
        studentId: { type: Schema.Types.ObjectId, ref: "StudentProfile", required: true },
        marksObtained: { type: Number, min: 0 },
        attendanceState: {
          type: String,
          enum: ["present", "absent", "not_assessed"],
          default: "present"
        },
        remark: { type: String, trim: true, maxlength: 200 }
      }
    ],
    correctionHistory: [
      {
        _id: false,
        correctedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        reason: { type: String, required: true, trim: true, maxlength: 400 },
        previousRowCount: { type: Number, required: true },
        newRowCount: { type: Number, required: true },
        correctedAt: { type: Date, required: true }
      }
    ],
    reviewComment: { type: String, trim: true, maxlength: 400 },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    publishedAt: { type: Date }
  },
  { timestamps: true, versionKey: false }
);
assessmentSchema.index({ institutionId: 1, groupId: 1, subjectId: 1, status: 1 });
assessmentSchema.index({ institutionId: 1, status: 1, date: -1 });

/* ==========================================================================
   4. Assignments & Submissions
   ========================================================================== */
export interface IAssignment {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  groupId: Types.ObjectId;
  subjectId: Types.ObjectId;
  createdByUserId: Types.ObjectId;
  title: string;
  instructions: string;
  dueDate: string; // YYYY-MM-DD
  maxMarks: number;
  status: "draft" | "published" | "closed";
  createdAt: Date;
  updatedAt: Date;
}

const assignmentSchema = new Schema<IAssignment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    groupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup", required: true },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    instructions: { type: String, required: true, trim: true, maxlength: 3000 },
    dueDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    maxMarks: { type: Number, required: true, min: 1, max: 500, default: 20 },
    status: { type: String, enum: ["draft", "published", "closed"], default: "draft" }
  },
  { timestamps: true, versionKey: false }
);
assignmentSchema.index({ institutionId: 1, groupId: 1, status: 1, dueDate: 1 });

export interface ISubmission {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  assignmentId: Types.ObjectId;
  studentId: Types.ObjectId;
  submittedByUserId: Types.ObjectId;
  content: string;
  externalUrl?: string;
  status: "submitted" | "resubmission_requested" | "reviewed";
  marksAwarded?: number;
  feedback?: string;
  reviewedByUserId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const submissionSchema = new Schema<ISubmission>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    assignmentId: { type: Schema.Types.ObjectId, ref: "Assignment", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "StudentProfile", required: true },
    submittedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true, trim: true, maxlength: 5000 },
    externalUrl: { type: String, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["submitted", "resubmission_requested", "reviewed"],
      default: "submitted"
    },
    marksAwarded: { type: Number, min: 0 },
    feedback: { type: String, trim: true, maxlength: 1000 },
    reviewedByUserId: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true, versionKey: false }
);
submissionSchema.index({ institutionId: 1, assignmentId: 1, studentId: 1 }, { unique: true });

/* ==========================================================================
   5. Leave & Absence Requests
   ========================================================================== */
export interface ILeaveRequest {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  requestedByUserId: Types.ObjectId;
  startDate: string;
  endDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  reviewerUserId?: Types.ObjectId;
  reviewerComment?: string;
  createdAt: Date;
  updatedAt: Date;
}

const leaveRequestSchema = new Schema<ILeaveRequest>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "StudentProfile", required: true },
    requestedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    startDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    endDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    reason: { type: String, required: true, trim: true, maxlength: 800 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending"
    },
    reviewerUserId: { type: Schema.Types.ObjectId, ref: "User" },
    reviewerComment: { type: String, trim: true, maxlength: 400 }
  },
  { timestamps: true, versionKey: false }
);
leaveRequestSchema.index({ institutionId: 1, studentId: 1, startDate: -1 });
leaveRequestSchema.index({ institutionId: 1, status: 1, createdAt: -1 });

/* ==========================================================================
   6. Scoped Institutional Notices
   ========================================================================== */
export interface INotice {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  authorUserId: Types.ObjectId;
  title: string;
  body: string;
  audienceType: "institution" | "department" | "group" | "role";
  audienceId?: Types.ObjectId;
  audienceRole?: string;
  priority: "normal" | "important";
  pinned: boolean;
  expiresAt?: string;
  status: "draft" | "published" | "archived";
  archivedAt?: Date;
  readByUserIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const noticeSchema = new Schema<INotice>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    authorUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    audienceType: {
      type: String,
      enum: ["institution", "department", "group", "role"],
      required: true
    },
    audienceId: { type: Schema.Types.ObjectId },
    audienceRole: { type: String, maxlength: 32 },
    priority: { type: String, enum: ["normal", "important"], default: "normal" },
    pinned: { type: Boolean, default: false },
    expiresAt: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    status: { type: String, enum: ["draft", "published", "archived"], default: "published" },
    archivedAt: { type: Date },
    readByUserIds: [{ type: Schema.Types.ObjectId, ref: "User" }]
  },
  { timestamps: true, versionKey: false }
);
noticeSchema.index({ institutionId: 1, status: 1, pinned: -1, createdAt: -1 });

/* ==========================================================================
   7. Calendar Holidays & Events
   ========================================================================== */
export interface IHolidayEvent {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  title: string;
  date: string;
  kind: "holiday" | "event" | "exam_window";
  description?: string;
  createdAt: Date;
}

const holidayEventSchema = new Schema<IHolidayEvent>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    kind: { type: String, enum: ["holiday", "event", "exam_window"], default: "event" },
    description: { type: String, trim: true, maxlength: 400 }
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);
holidayEventSchema.index({ institutionId: 1, date: 1 });

/* ==========================================================================
   8. MFA Enrollment Records (AES-256-GCM secret + replay guard + hashed recovery codes)
   ========================================================================== */
export interface IMfaFactor {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  institutionId: Types.ObjectId;
  secretCiphertext?: string;
  secretBase32?: string; // legacy Phase 3 migration read-only field
  enabled: boolean;
  lastUsedStep?: number;
  recoveryCodeHashes: string[];
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const mfaFactorSchema = new Schema<IMfaFactor>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    secretCiphertext: { type: String, select: false },
    secretBase32: { type: String, select: false },
    enabled: { type: Boolean, default: false },
    lastUsedStep: { type: Number },
    recoveryCodeHashes: { type: [String], default: [], select: false },
    verifiedAt: { type: Date }
  },
  { timestamps: true, versionKey: false }
);

export const AttendanceSessionModel = modelFor<IAttendanceSession>("AttendanceSession", attendanceSessionSchema);
export const TimetableEntryModel = modelFor<ITimetableEntry>("TimetableEntry", timetableEntrySchema);
export const AssessmentModel = modelFor<IAssessment>("Assessment", assessmentSchema);
export const AssignmentModel = modelFor<IAssignment>("Assignment", assignmentSchema);
export const SubmissionModel = modelFor<ISubmission>("Submission", submissionSchema);
export const LeaveRequestModel = modelFor<ILeaveRequest>("LeaveRequest", leaveRequestSchema);
export const NoticeModel = modelFor<INotice>("Notice", noticeSchema);
export const HolidayEventModel = modelFor<IHolidayEvent>("HolidayEvent", holidayEventSchema);
export const MfaFactorModel = modelFor<IMfaFactor>("MfaFactor", mfaFactorSchema);
