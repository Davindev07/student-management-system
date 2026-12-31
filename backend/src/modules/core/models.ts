import mongoose, { Schema, type Model, type Types } from "mongoose";
import { PLATFORM_ROLES, type InstitutionType, type PlatformRole } from "../../config/rbac.js";

/* ==========================================================================
   1. Institution (single-instance deployment now; scoped for multi-tenant path)
   ========================================================================== */
export interface IInstitution {
  _id: Types.ObjectId;
  name: string;
  code: string;
  type: InstitutionType;
  timezone: string;
  contactEmail?: string;
  activeAcademicYearId?: Types.ObjectId;
  requireAdultGuardianConsent: boolean;
  isSandbox?: boolean;
  sandboxExpiresAt?: Date;
  sandboxOwnerEmail?: string;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const institutionSchema = new Schema<IInstitution>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 32, unique: true },
    type: { type: String, required: true, enum: ["school", "college"] },
    timezone: { type: String, default: "Asia/Kolkata", trim: true, maxlength: 64 },
    contactEmail: { type: String, trim: true, lowercase: true, maxlength: 160 },
    activeAcademicYearId: { type: Schema.Types.ObjectId, ref: "AcademicYear" },
    requireAdultGuardianConsent: { type: Boolean, default: true },
    isSandbox: { type: Boolean, default: false, index: true },
    sandboxExpiresAt: { type: Date },
    sandboxOwnerEmail: { type: String, trim: true, lowercase: true, maxlength: 160 },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
institutionSchema.index({ isSandbox: 1, sandboxExpiresAt: 1 });

/* ==========================================================================
   2. User & Authentication
   ========================================================================== */
export interface IUser {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  email: string;
  fullName: string;
  passwordHash: string;
  roles: PlatformRole[];
  status: "active" | "inactive";
  mustChangePassword: boolean;
  lastLoginAt?: Date;
  passwordChangedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true, select: false },
    roles: {
      type: [String],
      enum: PLATFORM_ROLES,
      required: true,
      validate: [(v: string[]) => v.length > 0, "At least one role is required."]
    },
    status: { type: String, enum: ["active", "inactive"], default: "active" },
    mustChangePassword: { type: Boolean, default: false },
    lastLoginAt: { type: Date },
    passwordChangedAt: { type: Date, default: Date.now }
  },
  { timestamps: true, versionKey: false }
);
userSchema.index({ institutionId: 1, email: 1 }, { unique: true });
userSchema.index({ institutionId: 1, roles: 1, status: 1 });

/* ==========================================================================
   3. Session (opaque token SHA-256 hash only; TTL cleanup)
   ========================================================================== */
export interface ISession {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  institutionId: Types.ObjectId;
  tokenHash: string;
  csrfToken: string;
  userAgent?: string;
  mfaEnrollmentRequired?: boolean;
  impersonatedByUserId?: Types.ObjectId;
  impersonatedByEmail?: string;
  expiresAt: Date;
  revokedAt?: Date;
  createdAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    tokenHash: { type: String, required: true, unique: true },
    csrfToken: { type: String, required: true },
    userAgent: { type: String, maxlength: 240 },
    mfaEnrollmentRequired: { type: Boolean, default: false },
    impersonatedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    impersonatedByEmail: { type: String, trim: true, lowercase: true, maxlength: 160 },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date }
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/* ==========================================================================
   4. Password Reset Token (single-use, SHA-256 hash only, admin-assisted)
   ========================================================================== */
export interface IPasswordResetToken {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  institutionId: Types.ObjectId;
  issuedByUserId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
}

const passwordResetTokenSchema = new Schema<IPasswordResetToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    issuedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date }
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);
passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/* ==========================================================================
   5. Rate Limit Bucket (shared MongoDB persistence for serverless safety)
   ========================================================================== */
export interface IRateLimitBucket {
  _id: Types.ObjectId;
  key: string;
  count: number;
  resetAt: Date;
}

const rateLimitBucketSchema = new Schema<IRateLimitBucket>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 0 },
    resetAt: { type: Date, required: true }
  },
  { versionKey: false }
);
rateLimitBucketSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

/* ==========================================================================
   6. Configurable Academic Hierarchy (School + College unified model)
   ========================================================================== */
export interface IAcademicYear {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  label: string;
  startsOn: string;
  endsOn: string;
  isCurrent: boolean;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const academicYearSchema = new Schema<IAcademicYear>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    label: { type: String, required: true, trim: true, maxlength: 40 },
    startsOn: { type: String, required: true },
    endsOn: { type: String, required: true },
    isCurrent: { type: Boolean, default: false },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
academicYearSchema.index({ institutionId: 1, label: 1 }, { unique: true });

export interface IDepartment {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  name: string;
  code: string;
  hodUserId?: Types.ObjectId;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const departmentSchema = new Schema<IDepartment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 24 },
    hodUserId: { type: Schema.Types.ObjectId, ref: "User" },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
departmentSchema.index({ institutionId: 1, code: 1 }, { unique: true });

export interface IProgramme {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  departmentId: Types.ObjectId;
  name: string;
  code: string;
  durationTerms: number;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const programmeSchema = new Schema<IProgramme>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 24 },
    durationTerms: { type: Number, required: true, min: 1, max: 16, default: 6 },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
programmeSchema.index({ institutionId: 1, code: 1 }, { unique: true });

/**
 * Unified cohort/group entity supporting both:
 * - School: `standard` (e.g. Grade 10) -> `section` (e.g. Section A)
 * - College: `semester` (e.g. Sem 3) -> `batch` (e.g. Batch A)
 */
export interface IAcademicGroup {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  programmeId?: Types.ObjectId;
  kind: "standard" | "section" | "semester" | "batch";
  parentGroupId?: Types.ObjectId;
  coordinatorUserId?: Types.ObjectId;
  label: string;
  code: string;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const academicGroupSchema = new Schema<IAcademicGroup>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: "AcademicYear", required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
    programmeId: { type: Schema.Types.ObjectId, ref: "Programme" },
    kind: { type: String, required: true, enum: ["standard", "section", "semester", "batch"] },
    parentGroupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup" },
    coordinatorUserId: { type: Schema.Types.ObjectId, ref: "User" },
    label: { type: String, required: true, trim: true, maxlength: 100 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 32 },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
academicGroupSchema.index(
  { institutionId: 1, academicYearId: 1, code: 1 },
  { unique: true }
);
academicGroupSchema.index({ institutionId: 1, departmentId: 1, kind: 1 });

export interface ISubject {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  programmeId?: Types.ObjectId;
  groupId?: Types.ObjectId;
  name: string;
  code: string;
  credits?: number;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<ISubject>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
    programmeId: { type: Schema.Types.ObjectId, ref: "Programme" },
    groupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup" },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 24 },
    credits: { type: Number, min: 0, max: 20 },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
subjectSchema.index({ institutionId: 1, code: 1 }, { unique: true });

/* ==========================================================================
   7. Profiles, Enrollments, Teaching Assignments & Guardian Links
   ========================================================================== */
export interface IStudentProfile {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  userId?: Types.ObjectId;
  fullName: string;
  rollNo: string;
  classLabel: string;
  departmentId?: Types.ObjectId;
  programmeId?: Types.ObjectId;
  currentGroupId?: Types.ObjectId;
  email?: string;
  phone?: string;
  address?: string;
  dob?: string;
  isAdult?: boolean;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const studentProfileSchema = new Schema<IStudentProfile>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    rollNo: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    classLabel: { type: String, required: true, trim: true, maxlength: 100 },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
    programmeId: { type: Schema.Types.ObjectId, ref: "Programme" },
    currentGroupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup" },
    email: { type: String, trim: true, lowercase: true, maxlength: 160 },
    phone: { type: String, trim: true, maxlength: 30 },
    address: { type: String, trim: true, maxlength: 300 },
    dob: { type: String, trim: true },
    isAdult: { type: Boolean, default: false },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
studentProfileSchema.index({ institutionId: 1, rollNo: 1 }, { unique: true });
studentProfileSchema.index({ institutionId: 1, currentGroupId: 1, status: 1 });
studentProfileSchema.index({ institutionId: 1, userId: 1 }, { sparse: true });

export interface IFacultyProfile {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  userId?: Types.ObjectId;
  fullName: string;
  employeeCode: string;
  designation: string;
  departmentId?: Types.ObjectId;
  email?: string;
  phone?: string;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const facultyProfileSchema = new Schema<IFacultyProfile>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    employeeCode: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    designation: { type: String, required: true, trim: true, maxlength: 80 },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department" },
    email: { type: String, trim: true, lowercase: true, maxlength: 160 },
    phone: { type: String, trim: true, maxlength: 30 },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
facultyProfileSchema.index({ institutionId: 1, employeeCode: 1 }, { unique: true });
facultyProfileSchema.index({ institutionId: 1, departmentId: 1, status: 1 });

export interface IStudentEnrollment {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  groupId: Types.ObjectId;
  rollNoInYear: string;
  status: "active" | "promoted" | "withdrawn" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const studentEnrollmentSchema = new Schema<IStudentEnrollment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "StudentProfile", required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: "AcademicYear", required: true },
    groupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup", required: true },
    rollNoInYear: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    status: {
      type: String,
      enum: ["active", "promoted", "withdrawn", "archived"],
      default: "active"
    }
  },
  { timestamps: true, versionKey: false }
);
studentEnrollmentSchema.index(
  { institutionId: 1, studentId: 1, academicYearId: 1 },
  { unique: true }
);
studentEnrollmentSchema.index(
  { institutionId: 1, academicYearId: 1, groupId: 1, rollNoInYear: 1 },
  { unique: true }
);

export interface ITeachingAssignment {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  facultyId: Types.ObjectId;
  teacherUserId?: Types.ObjectId;
  subjectId: Types.ObjectId;
  groupId: Types.ObjectId;
  academicYearId: Types.ObjectId;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
}

const teachingAssignmentSchema = new Schema<ITeachingAssignment>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    facultyId: { type: Schema.Types.ObjectId, ref: "FacultyProfile", required: true },
    teacherUserId: { type: Schema.Types.ObjectId, ref: "User" },
    subjectId: { type: Schema.Types.ObjectId, ref: "Subject", required: true },
    groupId: { type: Schema.Types.ObjectId, ref: "AcademicGroup", required: true },
    academicYearId: { type: Schema.Types.ObjectId, ref: "AcademicYear", required: true },
    status: { type: String, enum: ["active", "archived"], default: "active" }
  },
  { timestamps: true, versionKey: false }
);
teachingAssignmentSchema.index(
  { institutionId: 1, facultyId: 1, subjectId: 1, groupId: 1, academicYearId: 1 },
  { unique: true }
);
teachingAssignmentSchema.index({ institutionId: 1, teacherUserId: 1, status: 1 });

export interface IGuardianLink {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  guardianUserId: Types.ObjectId;
  studentId: Types.ObjectId;
  relationship: "mother" | "father" | "guardian" | "other";
  consentStatus: "not_required" | "pending" | "granted" | "revoked";
  status: "active" | "revoked";
  verifiedByUserId: Types.ObjectId;
  revokedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const guardianLinkSchema = new Schema<IGuardianLink>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true },
    guardianUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    studentId: { type: Schema.Types.ObjectId, ref: "StudentProfile", required: true },
    relationship: {
      type: String,
      enum: ["mother", "father", "guardian", "other"],
      default: "guardian"
    },
    consentStatus: {
      type: String,
      enum: ["not_required", "pending", "granted", "revoked"],
      default: "not_required"
    },
    status: { type: String, enum: ["active", "revoked"], default: "active" },
    verifiedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    revokedAt: { type: Date }
  },
  { timestamps: true, versionKey: false }
);
guardianLinkSchema.index(
  { institutionId: 1, guardianUserId: 1, studentId: 1 },
  { unique: true }
);
guardianLinkSchema.index({ institutionId: 1, studentId: 1, status: 1 });

/* ==========================================================================
   8. Account Invitations (admin-controlled, single-use SHA-256 hash only)
   ========================================================================== */
export interface IInvitation {
  _id: Types.ObjectId;
  institutionId: Types.ObjectId;
  email: string;
  fullName: string;
  roles: PlatformRole[];
  tokenHash: string;
  createdByUserId: Types.ObjectId;
  expiresAt: Date;
  acceptedAt?: Date;
  acceptedUserId?: Types.ObjectId;
  revokedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", required: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    roles: {
      type: [String],
      enum: PLATFORM_ROLES,
      required: true,
      validate: [(v: string[]) => v.length > 0, "At least one role is required."]
    },
    tokenHash: { type: String, required: true, unique: true },
    createdByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true },
    acceptedAt: { type: Date },
    acceptedUserId: { type: Schema.Types.ObjectId, ref: "User" },
    revokedAt: { type: Date }
  },
  { timestamps: true, versionKey: false }
);
invitationSchema.index({ institutionId: 1, email: 1, createdAt: -1 });
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/* ==========================================================================
   9. Append-Only Security & Administrative Audit Log
   ========================================================================== */
export interface IAuditLog {
  _id: Types.ObjectId;
  institutionId?: Types.ObjectId;
  actorUserId?: Types.ObjectId;
  actorRoles: string[];
  action: string;
  resourceType: string;
  resourceId?: string;
  outcome: "success" | "denied" | "failure";
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", index: true },
    actorUserId: { type: Schema.Types.ObjectId, ref: "User" },
    actorRoles: { type: [String], default: [] },
    action: { type: String, required: true, maxlength: 80 },
    resourceType: { type: String, required: true, maxlength: 60 },
    resourceId: { type: String, maxlength: 80 },
    outcome: { type: String, enum: ["success", "denied", "failure"], default: "success" },
    metadata: { type: Schema.Types.Mixed }
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);
auditLogSchema.index({ institutionId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

function modelFor<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T>) || mongoose.model<T>(name, schema);
}

export const InstitutionModel = modelFor<IInstitution>("Institution", institutionSchema);
export const UserModel = modelFor<IUser>("User", userSchema);
export const SessionModel = modelFor<ISession>("Session", sessionSchema);
export const PasswordResetTokenModel = modelFor<IPasswordResetToken>(
  "PasswordResetToken",
  passwordResetTokenSchema
);
export const RateLimitBucketModel = modelFor<IRateLimitBucket>(
  "RateLimitBucket",
  rateLimitBucketSchema
);
export const AcademicYearModel = modelFor<IAcademicYear>("AcademicYear", academicYearSchema);
export const DepartmentModel = modelFor<IDepartment>("Department", departmentSchema);
export const ProgrammeModel = modelFor<IProgramme>("Programme", programmeSchema);
export const AcademicGroupModel = modelFor<IAcademicGroup>("AcademicGroup", academicGroupSchema);
export const SubjectModel = modelFor<ISubject>("Subject", subjectSchema);
export const StudentProfileModel = modelFor<IStudentProfile>("StudentProfile", studentProfileSchema);
export const FacultyProfileModel = modelFor<IFacultyProfile>("FacultyProfile", facultyProfileSchema);
export const StudentEnrollmentModel = modelFor<IStudentEnrollment>(
  "StudentEnrollment",
  studentEnrollmentSchema
);
export const TeachingAssignmentModel = modelFor<ITeachingAssignment>(
  "TeachingAssignment",
  teachingAssignmentSchema
);
export const GuardianLinkModel = modelFor<IGuardianLink>("GuardianLink", guardianLinkSchema);
export const InvitationModel = modelFor<IInvitation>("Invitation", invitationSchema);
export const AuditLogModel = modelFor<IAuditLog>("AuditLog", auditLogSchema);
