import type { PlatformRole } from "../../types/academic";

export type GuideSectionId =
  | "getting-started"
  | "role-administrator"
  | "role-principal"
  | "role-hod"
  | "role-teacher"
  | "role-student"
  | "role-parent"
  | "shared-features"
  | "troubleshooting";

export interface GuideTopic {
  id: string;
  title: string;
  summary: string;
  permissions: string;
  prerequisites?: string;
  steps: string[];
  outcome: string;
  availabilityNote?: string;
  tryItHref?: string;
  tryItLabel?: string;
  keywords: string[];
  relatedIds?: string[];
}

export interface GuideSection {
  id: GuideSectionId;
  navLabel: string;
  shortLabel: string;
  title: string;
  intro: string;
  roleId?: PlatformRole;
  topics: GuideTopic[];
}

export interface GuideFaq {
  id: string;
  question: string;
  answer: string;
  sectionId: GuideSectionId;
}

export const THREE_PATHS_SUMMARY = [
  {
    id: "demo",
    title: "Explore Demo",
    who: "Anyone evaluating Scholia",
    accountNeeded: "No account or email",
    dataType: "Fictional records inside your browser only",
    roleSwitching: "Switch all 6 roles instantly",
    expiry: "Resets when you refresh or click Reset",
    href: "/demo",
    ctaLabel: "Open public demo"
  },
  {
    id: "sample",
    title: "Try Sample Workspace",
    who: "Evaluators testing real workflows",
    accountNeeded: "One email & 12+ character password",
    dataType: "Private, pre-populated fictional workspace",
    roleSwitching: "Switch all 6 included personas securely",
    expiry: "Expires after 7 days (reset or delete anytime)",
    href: "/register?mode=sample",
    ctaLabel: "Create sample workspace"
  },
  {
    id: "institution",
    title: "Manage My Institution",
    who: "Schools & colleges with real records",
    accountNeeded: "Reviewed admin setup or single-use invite",
    dataType: "Clean, permanent institutional workspace",
    roleSwitching: "Strict single-role access per account",
    expiry: "Permanent institutional workspace",
    href: "/register?mode=institution",
    ctaLabel: "View institution setup"
  }
] as const;

export const ROLE_CAPABILITY_MATRIX: Array<{
  area: string;
  administrator: string;
  principal: string;
  hod: string;
  teacher: string;
  student: string;
  parent: string;
}> = [
  {
    area: "Dashboard overview",
    administrator: "Full campus",
    principal: "Campus analytics",
    hod: "Assigned dept",
    teacher: "My classes",
    student: "My ledger",
    parent: "Linked child"
  },
  {
    area: "Attendance",
    administrator: "Record & view",
    principal: "View summary",
    hod: "Record & view",
    teacher: "Record & view",
    student: "Own history",
    parent: "Child history"
  },
  {
    area: "Timetable",
    administrator: "Add & cancel",
    principal: "View campus",
    hod: "View dept",
    teacher: "View assigned",
    student: "View cohort",
    parent: "View child"
  },
  {
    area: "Exams & marks",
    administrator: "Edit, approve, publish",
    principal: "Published insights",
    hod: "Approve & publish",
    teacher: "Enter & submit",
    student: "Published only",
    parent: "Published only"
  },
  {
    area: "Assignments",
    administrator: "View all",
    principal: "View all",
    hod: "View dept",
    teacher: "View assigned",
    student: "View & submit",
    parent: "View child"
  },
  {
    area: "Leave requests",
    administrator: "Create & decide",
    principal: "View summary",
    hod: "Approve / reject",
    teacher: "Approve / reject",
    student: "Submit & track",
    parent: "Submit for child"
  },
  {
    area: "Notices & calendar",
    administrator: "Publish & pin",
    principal: "Publish & pin",
    hod: "Publish & pin",
    teacher: "Read & export",
    student: "Read & export",
    parent: "Read & export"
  },
  {
    area: "Reports & CSV export",
    administrator: "All 7 reports",
    principal: "All 7 reports",
    hod: "6 dept reports",
    teacher: "6 class reports",
    student: "3 personal reports",
    parent: "3 child reports"
  },
  {
    area: "Users, roles & invites",
    administrator: "Full control",
    principal: "No access",
    hod: "No access",
    teacher: "No access",
    student: "No access",
    parent: "No access"
  },
  {
    area: "Guardians & consent",
    administrator: "Grant & revoke",
    principal: "Read only",
    hod: "No access",
    teacher: "No access",
    student: "Consent notice",
    parent: "Linked only"
  },
  {
    area: "Audit log",
    administrator: "Read only",
    principal: "Read only",
    hod: "No access",
    teacher: "No access",
    student: "No access",
    parent: "No access"
  }
];

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "getting-started",
    navLabel: "Getting started",
    shortLabel: "Start",
    title: "Getting started with Scholia",
    intro:
      "Learn what Scholia does, choose the right way to start, and understand how sample and genuine institutional accounts stay strictly separate.",
    topics: [
      {
        id: "gs-what-is-scholia",
        title: "What Scholia is & who can use it",
        summary:
          "Scholia Academic OS is a unified school and college management workspace built for six everyday roles: Administrators, Principals/Directors, HODs/Supervisors, Teachers/Faculty, Students, and Parents/Guardians.",
        permissions: "Everyone (public pages require no account).",
        steps: [
          "Schools organize records by Academic Year → Standard/Class → Section → Subject.",
          "Colleges organize records by Department → Programme → Academic Year → Semester → Batch → Subject.",
          "Each person sees only the menus, records, and actions allowed for their assigned role."
        ],
        outcome:
          "Everyone—from campus leadership to parents—works from the same reliable schedule, attendance register, and published results without chasing screenshots across messaging apps.",
        tryItHref: "/demo",
        tryItLabel: "Explore live demo",
        keywords: ["overview", "school", "college", "roles", "introduction", "hierarchy"],
        relatedIds: ["gs-three-paths", "gs-demo-personas"]
      },
      {
        id: "gs-three-paths",
        title: "Choosing between Demo, Sample Workspace & Real Institution",
        summary:
          "Use the path that matches what you need today. Sample and demonstration data never mix with genuine institutional records.",
        permissions: "Open to all visitors.",
        steps: [
          "Pick Explore Demo (/demo) if you want to click around immediately without entering an email or creating an account.",
          "Pick Try Sample Workspace (/register?mode=sample) if you want your own private 7-day sandbox with realistic example students, attendance, timetables, exams, and switchable roles.",
          "Pick Manage My Institution (/register?mode=institution) if your school or college is ready for a clean, permanent workspace with verified administrator onboarding and mandatory authenticator protection."
        ],
        outcome:
          "Your data stays in the right place. Public demo edits never leave your browser, sample sandboxes live in isolated temporary workspaces, and genuine institutions stay completely separate.",
        tryItHref: "/register",
        tryItLabel: "Compare onboarding paths",
        keywords: ["demo", "sample", "sandbox", "real institution", "difference", "onboarding", "register"],
        relatedIds: ["gs-create-sample", "gs-institution-onboarding", "gs-demo-personas"]
      },
      {
        id: "gs-create-sample",
        title: "Creating & returning to a Sample Workspace",
        summary:
          "Launch a private sample school or college in under a minute using one email and password of your choice.",
        permissions: "Any visitor (subject to fair-use hourly rate limit and active sandbox capacity).",
        prerequisites: "An email address and a password with at least 12 characters.",
        steps: [
          "Open /register and stay on the 'Create sample workspace' tab.",
          "Choose College (Semesters & Batches) or School (Classes & Sections) and optionally enter a workspace name.",
          "Enter your display name, an email address for returning later, and a password (12+ characters).",
          "Click 'Create sample workspace'. Scholia populates synthetic records and signs you straight into your Administrator view."
        ],
        outcome:
          "To return later within 7 days, open /login and sign in with that exact email and password. If you are switching back to your sample workspace after trying another experience, use the 'View as' role switcher inside the top banner.",
        availabilityNote:
          "Your sample email is only used to sign back into your sandbox. Scholia does not send marketing or verification emails to it, and it can never shadow or replace a real invited institution account.",
        tryItHref: "/register?mode=sample",
        tryItLabel: "Launch sample workspace",
        keywords: ["create account", "sample workspace", "sandbox", "12 characters", "returning user", "expiry"],
        relatedIds: ["gs-sample-lifecycle", "gs-role-switching"]
      },
      {
        id: "gs-demo-personas",
        title: "Which credentials belong to each experience",
        summary:
          "Avoid confusion about fictional example emails displayed inside sample workspaces.",
        permissions: "All users.",
        steps: [
          "In the Public Demo (/demo), no email or password is needed at all.",
          "In a Sample Workspace, ONLY the email and password you entered during creation are your real sign-in credentials.",
          "The five fictional persona emails shown on /register (for Dr. Ananya Mehta, Rohan Shah, Priya Desai, Aarav Joshi, and Rajesh Joshi) are display labels—NOT independent login accounts or real inboxes.",
          "In a Genuine Institution, sign in ONLY with the account created for you by your administrator or activated through your single-use invitation link."
        ],
        outcome:
          "You will never get stuck trying to log in with a fictional persona email or wondering why a password is not accepted.",
        keywords: ["credentials", "persona", "email", "login", "scholia.example", "fake email"],
        relatedIds: ["gs-role-switching", "ts-wrong-credentials"]
      },
      {
        id: "gs-role-switching",
        title: "Switching roles inside a Sample Workspace",
        summary:
          "Experience all six role views inside your private sandbox without creating six separate accounts.",
        permissions: "Sample workspaces only. Disabled on genuine institutions for security.",
        steps: [
          "Sign in to your Sample Workspace and look at the amber 'Sample workspace' bar beneath the top header.",
          "Open the 'View as' dropdown menu.",
          "Pick Administrator, Principal / Director, HOD / Supervisor, Teacher / Faculty, Student, or Parent / Guardian.",
          "Scholia securely refreshes your session to that persona and opens their matching dashboard."
        ],
        outcome:
          "You can immediately test how a teacher's attendance entry or an HOD's marks publication appears to students and parents—using real server-side permission checks.",
        keywords: ["switch role", "view as", "persona", "sandbox banner", "six roles"],
        relatedIds: ["gs-sample-lifecycle"]
      },
      {
        id: "gs-sample-lifecycle",
        title: "Sample workspace reset, 7-day expiry & deletion",
        summary:
          "Keep your evaluation tidy or start fresh with one click inside the Sample Workspace banner.",
        permissions: "Anyone signed into a Sample Workspace.",
        steps: [
          "Check the expiry date shown directly inside the amber 'Sample workspace' bar.",
          "To restore the original example students, attendance, and assessments, click 'Reset data' and confirm.",
          "To permanently remove your sandbox immediately, click 'Delete' and confirm. You will be signed out right away.",
          "After 7 days, expired sandboxes stop accepting sign-ins and are automatically cleared."
        ],
        outcome:
          "Resetting and deleting only ever affect your isolated sample workspace—never any real institution.",
        keywords: ["reset", "delete", "expire", "7 days", "cleanup", "remove sandbox"],
        relatedIds: ["ts-expired-sandbox"]
      },
      {
        id: "gs-invitations",
        title: "Accepting an invitation & activating your account",
        summary:
          "Staff, students, and guardians in genuine institutions join using a private, single-use invitation link.",
        permissions: "Anyone holding an active invitation token issued by their administrator.",
        prerequisites: "The full invitation link or token from your administrator, plus a 12+ character password.",
        steps: [
          "Open the link sent by your administrator (it opens /register?token=... automatically) or go to /register and pick 'Accept invitation'.",
          "Confirm the single-use token is filled in.",
          "Optionally enter your full name if you want to adjust how your administrator spelled it.",
          "Choose a password of at least 12 characters, confirm it, and click 'Activate account'.",
          "Go to /login and sign in with your email and new password."
        ],
        outcome:
          "Your institution, email, and role are locked by the server to what your administrator issued. The token stops working immediately after one use.",
        tryItHref: "/register?mode=invite",
        tryItLabel: "Open invitation screen",
        keywords: ["invite", "invitation", "token", "activate", "join", "single-use"],
        relatedIds: ["ts-invitation-errors", "admin-users-invites"]
      },
      {
        id: "gs-sign-in-out",
        title: "Signing in, signing out & returning users",
        summary:
          "Access your workspace safely on shared school computers or personal phones.",
        permissions: "All registered users.",
        steps: [
          "Visit /login. The portal tabs (Admin, Leadership, Faculty, Student, Parent) give helpful context, while your actual permissions are always verified by the server.",
          "Enter your email and password. If two-factor authentication (MFA) is enabled, enter the 6-digit code from your authenticator app or an unused recovery code when prompted.",
          "When finished—especially on shared devices—click 'Sign out' at the bottom of the left navigation menu."
        ],
        outcome:
          "Signing out revokes your current browser session and clears local shortcut history so the next person on that device cannot see your workspace.",
        tryItHref: "/login",
        tryItLabel: "Go to Sign in",
        keywords: ["sign in", "sign out", "logout", "login", "shared device", "session"],
        relatedIds: ["shared-sessions", "shared-mfa"]
      },
      {
        id: "gs-institution-onboarding",
        title: "Onboarding a genuine school or college",
        summary:
          "Because Scholia intentionally operates without a paid automated email service, real institutions go through a brief operator-reviewed setup.",
        permissions: "School or college administrators / founders.",
        steps: [
          "Open /contact?category=onboarding and state whether you run a school or college.",
          "Verify administrator identity and data-governance preferences privately with the operator.",
          "Receive your clean, empty institution workspace (zero fictional records mixed in).",
          "Sign in, enroll mandatory authenticator MFA, configure your academic structure, and issue private single-use invitations to staff, students, and guardians."
        ],
        outcome:
          "Your real student records stay separated from public demos and protected by mandatory administrator MFA from day one.",
        tryItHref: "/contact?category=onboarding",
        tryItLabel: "Request institution onboarding",
        keywords: ["real institution", "school setup", "college setup", "genuine", "approval", "onboarding"],
        relatedIds: ["gs-three-paths", "admin-institution"]
      }
    ]
  },
  {
    id: "role-administrator",
    navLabel: "Administrator",
    shortLabel: "Admin",
    title: "Administrator guide",
    intro:
      "Set up your school or college structure, invite accounts, manage guardian consent, monitor campus operations, and protect privileged access.",
    roleId: "administrator",
    topics: [
      {
        id: "admin-dashboard",
        title: "Administrator dashboard & setup checklist",
        summary:
          "See campus totals, student distribution by cohort, pending queues, recent activity, and a live setup checklist in one view.",
        permissions: "Administrator only.",
        steps: [
          "Open Workspace (/platform) after signing in.",
          "Check the four top totals: Active students, Active faculty, Classes/batches, and Attendance rate.",
          "Follow the Setup checklist on the right to jump straight to any incomplete foundation (academic years, groups, users, etc.).",
          "Watch the Pending queue for marks awaiting review and open leave requests."
        ],
        outcome:
          "You know immediately what is configured, what needs attention today, and which records changed most recently.",
        tryItHref: "/platform",
        tryItLabel: "Open Workspace",
        keywords: ["admin dashboard", "setup checklist", "totals", "overview"],
        relatedIds: ["admin-institution", "admin-structure"]
      },
      {
        id: "admin-institution",
        title: "Institution configuration & consent policy",
        summary:
          "Configure your campus name, school vs. college model, timezone, contact email, and adult-student guardian consent rule.",
        permissions: "Administrator edits; Principal/Director has read-only visibility.",
        steps: [
          "Go to Institution (/platform/institution).",
          "Update your institution name, select School or College structure, and set your timezone (e.g., Asia/Kolkata).",
          "Add an institutional contact email for records.",
          "Keep 'Require explicit student consent before guardians can access adult college student records' checked if your college requires student sign-off.",
          "Click 'Save settings'."
        ],
        outcome:
          "Your sidebar subtitle, academic structure terminology, and guardian consent enforcement update immediately.",
        tryItHref: "/platform/institution",
        tryItLabel: "Open Institution settings",
        keywords: ["institution settings", "timezone", "school mode", "college mode", "consent policy"],
        relatedIds: ["admin-guardians"]
      },
      {
        id: "admin-structure",
        title: "Academic years, groups & subjects",
        summary:
          "Build the calendar backbone that connects students, faculty, timetables, attendance, and exams.",
        permissions: "Administrator adds records; Principal, HOD, and Teacher can view.",
        steps: [
          "Open Structure (/platform/academics).",
          "Add an Academic year first (for example, 2026-2027).",
          "Add Subjects with both a readable name and short code (for example, Mathematics / MATH-10).",
          "Under Standards & sections (school) or Semesters & batches (college), choose the group kind, enter a label and short code, and click 'Add group'."
        ],
        outcome:
          "New academic years, cohorts, and subjects become immediately selectable in Attendance, Timetable, and reporting views.",
        availabilityNote:
          "Departments and degree programmes in college mode are stored in the backend schema and pre-populated in sample workspaces; in the current web screen, administrators directly create Academic Years, Groups (Standard/Section/Semester/Batch), and Subjects.",
        tryItHref: "/platform/academics",
        tryItLabel: "Open Structure",
        keywords: ["academic year", "semester", "batch", "standard", "section", "department", "programme", "subject"],
        relatedIds: ["admin-timetable", "admin-students"]
      },
      {
        id: "admin-users-invites",
        title: "User accounts, invitations & roles",
        summary:
          "Provision accounts directly or issue safer single-use invitation links where users pick their own passwords.",
        permissions: "Administrator only.",
        steps: [
          "Open Users & roles (/platform/users).",
          "To invite someone securely (recommended), switch to the 'Invitations' tab and click 'Invite user'. Enter their name, email, role, and expiry window (24 hours, 72 hours, or 7 days).",
          "Copy the generated link immediately and share it privately—only a secure hash is stored on the server.",
          "If a link needs to be replaced before use, click 'Regenerate' (which invalidates the old link) or 'Revoke' to cancel it.",
          "To create an account directly with a temporary password (10+ characters), click 'Create account'. The user will be prompted to change it.",
          "Use 'Reset token' on any user row to issue a single-use password recovery token, or 'Deactivate' to disable access and immediately end active sessions."
        ],
        outcome:
          "Every account in your institution is deliberately created and scoped to an authorized role.",
        tryItHref: "/platform/users",
        tryItLabel: "Open Users & roles",
        keywords: ["users", "invite", "invitation", "roles", "deactivate", "reset token", "permissions"],
        relatedIds: ["gs-invitations", "shared-password"]
      },
      {
        id: "admin-faculty",
        title: "Faculty profiles & teaching assignments",
        summary:
          "Maintain the teaching staff directory used by timetables and academic assignments.",
        permissions: "Administrator creates profiles; Principal and HOD can view.",
        steps: [
          "Open Faculty (/platform/faculty).",
          "Click 'Add faculty' and enter Full name, Employee code, Designation, and optional email.",
          "Click 'Save faculty'."
        ],
        outcome:
          "Faculty profiles appear immediately in the directory and in the Timetable scheduler dropdown.",
        availabilityNote:
          "Linking a faculty profile to specific taught subject-group pairs (teaching assignments) is enforced server-side and pre-configured in sample workspaces; ask your setup operator if adding new assignment links via API.",
        tryItHref: "/platform/faculty",
        tryItLabel: "Open Faculty",
        keywords: ["faculty", "teacher profile", "employee code", "teaching assignments"],
        relatedIds: ["admin-timetable"]
      },
      {
        id: "admin-students",
        title: "Student directory & enrollment",
        summary:
          "Search, add, inspect, and safely archive student records without deleting academic history.",
        permissions: "Administrator creates and archives; other roles view only students in their allowed scope.",
        steps: [
          "Open Students (/platform/students).",
          "Search by student name, roll number, or class/batch label.",
          "Click 'Add student' to create a profile with Full name, Roll number, Class/Batch, optional email, and the 'Adult college student' consent checkbox when applicable.",
          "Click any student's name to open their full academic workspace (/platform/students/:id) showing attendance %, assessments, and leave history.",
          "Use 'Archive' instead of deleting when a student leaves—this preserves historical records safely."
        ],
        outcome:
          "Student profiles stay searchable, auditable, and strictly scoped to authorized staff and guardians.",
        tryItHref: "/platform/students",
        tryItLabel: "Open Students",
        keywords: ["students", "add student", "archive", "enrollment", "roll number", "adult student"],
        relatedIds: ["admin-guardians", "student-profile"]
      },
      {
        id: "admin-guardians",
        title: "Guardian links & adult-student consent",
        summary:
          "Control which parent or guardian accounts can view each student's attendance, results, and notices.",
        permissions: "Administrator manages consent & revocation; Principal/Director has read-only view.",
        steps: [
          "Open Guardians (/platform/guardians).",
          "Review each row's Guardian, Student, Consent status (not required, pending, granted, revoked), and Link status.",
          "For adult college students whose consent is pending, click 'Grant consent' only after receiving documented student approval.",
          "Click 'Revoke' at any time to terminate a guardian's access immediately."
        ],
        outcome:
          "Guardians can never browse other students or see an adult student's records without active consent.",
        availabilityNote:
          "Existing links appear here for consent management and instant revocation. Creating brand-new guardian-to-student link records is performed through institutional setup/API.",
        tryItHref: "/platform/guardians",
        tryItLabel: "Open Guardians",
        keywords: ["guardian", "parent link", "consent", "revoke", "adult student"],
        relatedIds: ["admin-institution", "parent-consent"]
      },
      {
        id: "admin-timetable",
        title: "Timetable management & conflict checks",
        summary:
          "Publish weekly class and lecture schedules while Scholia automatically blocks double-booking.",
        permissions: "Administrator adds and cancels slots; all other roles view their allowed schedule.",
        steps: [
          "Open Timetable (/platform/timetable).",
          "Choose Day, Start time, End time, Room, Group, Subject, and Faculty.",
          "Click 'Schedule slot'. If the teacher, student group, or room is already booked during that time, Scholia rejects the conflict with a clear message.",
          "To cancel a class without erasing history, click 'Cancel' on the slot card."
        ],
        outcome:
          "Everyone sees an accurate, conflict-free weekly timetable across web and mobile.",
        tryItHref: "/platform/timetable",
        tryItLabel: "Open Timetable",
        keywords: ["timetable", "schedule", "conflict", "room", "cancel slot"],
        relatedIds: ["teacher-timetable"]
      },
      {
        id: "admin-audit",
        title: "Audit log & security oversight",
        summary:
          "Review an append-only, redacted history of logins, role changes, invitations, marks approvals, and revocations.",
        permissions: "Administrator and Principal/Director (read-only).",
        steps: [
          "Open Audit log (/platform/audit).",
          "Check each event's Action code, Resource type, Outcome (success, denied, or error), Actor roles, and Timestamp.",
          "Passwords, tokens, authenticator secrets, and raw session IDs are never recorded in this log."
        ],
        outcome:
          "Leadership has a dependable record of sensitive administrative activity for accountability and troubleshooting.",
        tryItHref: "/platform/audit",
        tryItLabel: "Open Audit log",
        keywords: ["audit", "activity log", "security log", "history", "denied"],
        relatedIds: ["shared-mfa", "shared-sessions"]
      },
      {
        id: "admin-ops",
        title: "Attendance, assessments, notices, leaves & reports",
        summary:
          "Administrators can also step into any daily academic operation when backing up staff or running end-of-term reporting.",
        permissions: "Administrator has campus-wide operational access.",
        steps: [
          "Attendance (/platform/attendance): record drafts, submit registers, and review recorded sessions.",
          "Exams & marks (/platform/assessments): edit draft marks, approve submitted sheets, publish results, or perform reasoned corrections on published marks.",
          "Leave requests (/platform/leaves): submit requests on a student's behalf or approve/reject pending leaves.",
          "Notices (/platform/notices): publish campus-wide announcements with Normal or Important priority and optional pinning.",
          "Reports (/platform/reports): preview all 7 institutional reports, filter by date, download CSV, or print to PDF."
        ],
        outcome:
          "Administrators can cover urgent workflows seamlessly without leaving a single workspace.",
        tryItHref: "/platform/reports",
        tryItLabel: "Open Reports",
        keywords: ["admin reports", "csv", "notices", "leaves", "marks", "attendance"],
        relatedIds: ["teacher-attendance", "hod-approvals", "shared-reports"]
      }
    ]
  },
  {
    id: "role-principal",
    navLabel: "Principal / Director",
    shortLabel: "Principal",
    title: "Principal / Director guide",
    intro:
      "Monitor campus-wide attendance trends, published academic outcomes, cohorts needing support, and official communications without getting buried in daily setup forms.",
    roleId: "principal",
    topics: [
      {
        id: "principal-dashboard",
        title: "Leadership briefing & cohort comparisons",
        summary:
          "Get an immediate pulse on campus attendance, published exam progress, active enrollment, and pending leaves.",
        permissions: "Principal / Director.",
        steps: [
          "Open Workspace (/platform).",
          "Review the four headline figures: Campus attendance, Published exams, Active students, and Leave pending.",
          "Inspect the Attendance trend chart (excludes cancelled registers and excused absences) and Cohort attendance comparison.",
          "Compare Published performance by cohort—draft or unapproved marks are always excluded from averages."
        ],
        outcome:
          "Decisions are grounded strictly in verified, published academic data rather than incomplete teacher drafts.",
        tryItHref: "/platform",
        tryItLabel: "Open Leadership briefing",
        keywords: ["principal", "director", "leadership", "analytics", "trend", "comparison"],
        relatedIds: ["principal-support", "shared-reports"]
      },
      {
        id: "principal-support",
        title: "Spotting cohorts needing attendance support",
        summary:
          "Identify classes or batches falling below the 75% attendance indicator early in the term.",
        permissions: "Principal / Director.",
        steps: [
          "Check the 'Support indicators & notices' panel on your Workspace dashboard.",
          "Any cohort below 75% recorded attendance is highlighted with its exact percentage.",
          "Open Reports (/platform/reports) and pick 'Class / batch attendance' or 'Student attendance' to drill down and export for follow-up."
        ],
        outcome:
          "Academic coordinators can intervene early before students miss critical term requirements.",
        tryItHref: "/platform/reports",
        tryItLabel: "Open Attendance reports",
        keywords: ["75%", "support indicator", "low attendance", "at risk", "cohorts"],
        relatedIds: ["principal-notices"]
      },
      {
        id: "principal-notices",
        title: "Notices, calendar & institutional oversight",
        summary:
          "Publish campus-wide announcements, inspect upcoming dates, and review read-only governance settings.",
        permissions: "Principal / Director.",
        steps: [
          "Open Notices (/platform/notices) to publish Important or Normal circulars and pin urgent messages to the top.",
          "Open Calendar (/platform/calendar) to review exams, deadlines, holidays, and approved leaves, or export an .ics calendar file.",
          "Visit Institution (/platform/institution), Guardians (/platform/guardians), Faculty (/platform/faculty), and Audit log (/platform/audit) in read-only mode to verify campus policies and compliance."
        ],
        outcome:
          "Leadership has full visibility across operations while configuration edits remain protected under Administrator control.",
        tryItHref: "/platform/notices",
        tryItLabel: "Open Notices",
        keywords: ["principal notices", "pin notice", "audit", "read-only", "boundaries"],
        relatedIds: ["admin-audit"]
      }
    ]
  },
  {
    id: "role-hod",
    navLabel: "HOD / Supervisor",
    shortLabel: "HOD",
    title: "HOD / Supervisor guide",
    intro:
      "Coordinate your assigned department or sections, review teacher mark submissions before publication, handle student leaves, and follow up on attendance.",
    roleId: "hod",
    topics: [
      {
        id: "hod-dashboard",
        title: "Departmental oversight dashboard",
        summary:
          "Focus strictly on the cohorts, faculty, and students inside your assigned department or stage.",
        permissions: "HOD / Supervisor (department-scoped).",
        steps: [
          "Open Workspace (/platform).",
          "Check your four department counts: Assigned cohorts, Marks to review, Awaiting publish, and Pending leaves.",
          "Use 'Students needing follow-up' to see individuals below 75% attendance and click any name to open their full record."
        ],
        outcome:
          "You see only your assigned cohorts—never unrelated departments—keeping review queues calm and actionable.",
        tryItHref: "/platform",
        tryItLabel: "Open HOD dashboard",
        keywords: ["hod", "supervisor", "coordinator", "department", "follow-up"],
        relatedIds: ["hod-approvals", "hod-leaves"]
      },
      {
        id: "hod-approvals",
        title: "Reviewing, returning, approving & publishing marks",
        summary:
          "Act as the quality gate so incomplete or erroneous exam marks never reach students or parents.",
        permissions: "HOD / Supervisor and Administrator.",
        steps: [
          "Open Exams & marks (/platform/assessments).",
          "Select an assessment with status 'submitted'. Review every student's attendance state and score.",
          "If something needs fixing, click 'Return for correction' so the teacher can edit and resubmit.",
          "If everything looks accurate, click 'Approve marks'.",
          "When ready to release to families, click 'Publish to students & parents'.",
          "If an error is discovered AFTER publication, click 'Controlled correction', enter a mandatory reason (5+ characters), update the marks, and click 'Apply audited correction'."
        ],
        outcome:
          "Students and parents see results strictly after publication, and every post-publish edit leaves a permanent reason in the correction history.",
        tryItHref: "/platform/assessments",
        tryItLabel: "Open Exams & marks",
        keywords: ["approve", "return", "publish", "marks", "correction", "workflow", "hod review"],
        relatedIds: ["teacher-marks"]
      },
      {
        id: "hod-leaves",
        title: "Leave request review & attendance monitoring",
        summary:
          "Approve or reject student leave requests within your scope and monitor department attendance.",
        permissions: "HOD / Supervisor (assigned cohorts).",
        steps: [
          "Open Leave requests (/platform/leaves) and review pending requests showing student name, date range, and reason.",
          "Click 'Approve' or 'Reject'. Approved leave automatically flags students inside future attendance registers.",
          "Open Attendance (/platform/attendance) to inspect or record registers for your assigned groups."
        ],
        outcome:
          "Approved leaves inform teachers accurately without silently overwriting past attendance entries.",
        tryItHref: "/platform/leaves",
        tryItLabel: "Open Leave requests",
        keywords: ["leave approval", "reject leave", "department attendance", "excused"],
        relatedIds: ["teacher-attendance"]
      },
      {
        id: "hod-scope",
        title: "Department-level visibility & access limits",
        summary:
          "Understand what HOD accounts can view and what stays reserved for campus Administrators.",
        permissions: "HOD / Supervisor.",
        steps: [
          "You can view Faculty (/platform/faculty), Structure (/platform/academics), Timetable (/platform/timetable), Assignments (/platform/assignments), Students (/platform/students), and 6 scoped Reports (/platform/reports).",
          "You can publish announcements in Notices (/platform/notices).",
          "You cannot manage user accounts, invitations, institution settings, guardian links, or the campus-wide audit log."
        ],
        outcome:
          "Department leaders have everything needed to run academic quality smoothly while protecting system-level security settings.",
        keywords: ["permissions", "scope", "restrictions", "hod access"],
        relatedIds: ["shared-reports"]
      }
    ]
  },
  {
    id: "role-teacher",
    navLabel: "Teacher / Faculty",
    shortLabel: "Teacher",
    title: "Teacher / Faculty guide",
    intro:
      "Take fast daily attendance, enter assessment marks like a spreadsheet, check your teaching schedule, and review assignments and leave requests.",
    roleId: "teacher",
    topics: [
      {
        id: "teacher-dashboard",
        title: "Daily teaching desk & assigned cohorts",
        summary:
          "Start each day with today's classes, pending registers, draft exams, and quick-action buttons.",
        permissions: "Teacher / Faculty.",
        steps: [
          "Open Workspace (/platform).",
          "Review 'Today's teaching schedule' and click 'Register' beside any period to jump to Attendance.",
          "Check your 'Assigned cohorts' list to confirm which subjects and batches are linked to your account."
        ],
        outcome:
          "Every daily classroom task is reachable within one tap on both phone and desktop.",
        tryItHref: "/platform",
        tryItLabel: "Open Teaching desk",
        keywords: ["teacher dashboard", "classes today", "schedule", "cohorts"],
        relatedIds: ["teacher-attendance", "teacher-marks"]
      },
      {
        id: "teacher-attendance",
        title: "Taking attendance, drafts & approved leaves",
        summary:
          "Record homeroom or subject-period registers quickly, save drafts, or confirm final submission.",
        permissions: "Teacher / Faculty (assigned groups), HOD, Administrator.",
        steps: [
          "Open Attendance (/platform/attendance).",
          "Select Group / Batch, optional Subject (leave blank for Homeroom/General), Date, and Period / Session label.",
          "Students with an approved leave request automatically display an 'Approved leave' badge and default to Excused.",
          "Use 'Mark all present' for speed, then tap Present, Absent, Late, or Excused for any exceptions.",
          "Click 'Save draft' to pause and finish later, or click 'Submit register' and confirm inside the dialog."
        ],
        outcome:
          "Submitted registers update attendance percentages immediately. Cancelled sessions and excused entries are excluded from percentage denominators, while both Present and Late count as attended.",
        tryItHref: "/platform/attendance",
        tryItLabel: "Open Attendance",
        keywords: ["attendance", "mark present", "absent", "late", "excused", "draft", "submit register"],
        relatedIds: ["hod-leaves", "ts-missing-data"]
      },
      {
        id: "teacher-marks",
        title: "Marks-entry spreadsheet & approval workflow",
        summary:
          "Enter marks rapidly using keyboard navigation or by pasting a column straight from Excel or Google Sheets.",
        permissions: "Teacher / Faculty (draft & returned assessments); HOD/Admin approve & publish.",
        steps: [
          "Open Exams & marks (/platform/assessments) and select an assessment with status 'draft' or 'returned'.",
          "Set each student's state to present, absent, or not assessed. Scores above maximum marks or negative values are blocked inline.",
          "Use Arrow Up / Arrow Down or Enter to move smoothly between student rows.",
          "Tip: Copy a vertical column of numbers from a spreadsheet and paste directly into the first mark input—Scholia fills down automatically.",
          "Click 'Save draft marks' first (the button displays an 'Unsaved changes' badge until saved).",
          "Once saved cleanly, click 'Submit for review' to send it to your HOD or Administrator."
        ],
        outcome:
          "Your marks move through Draft → Submitted → Approved → Published. If your browser closes with unsaved edits, Scholia warns you before leaving.",
        availabilityNote:
          "Teachers edit and submit existing assessments on this page. Creating brand-new assessment records is handled via institution setup/API.",
        tryItHref: "/platform/assessments",
        tryItLabel: "Open Exams & marks",
        keywords: ["marks", "spreadsheet", "paste", "keyboard", "enter", "arrow", "submit for review", "returned"],
        relatedIds: ["hod-approvals"]
      },
      {
        id: "teacher-timetable-assignments",
        title: "Timetable, assignments, leaves & notices",
        summary:
          "Check your weekly schedule, monitor coursework deadlines, act on student leave requests, and stay updated on campus notices.",
        permissions: "Teacher / Faculty.",
        steps: [
          "Open Timetable (/platform/timetable) to see your weekly periods, rooms, and cancelled slots.",
          "Open Assignments (/platform/assignments) to view coursework published for your cohorts and due dates.",
          "Open Leave requests (/platform/leaves) to approve or reject pending student requests in your assigned groups.",
          "Open Notices (/platform/notices) to read announcements and mark them read.",
          "Open Reports (/platform/reports) to preview and download 6 class/group reports in CSV or PDF format."
        ],
        outcome:
          "All supporting classroom communication lives neatly alongside your daily registers.",
        availabilityNote:
          "While the backend supports creating assignments and grading submissions with resubmission requests, the current web screen focuses on viewing assignments and student submissions.",
        tryItHref: "/platform/timetable",
        tryItLabel: "Open Timetable",
        keywords: ["teacher timetable", "assignments", "leaves", "notices", "teacher reports"],
        relatedIds: ["shared-calendar", "shared-account"]
      }
    ]
  },
  {
    id: "role-student",
    navLabel: "Student",
    shortLabel: "Student",
    title: "Student guide",
    intro:
      "Track your attendance percentage, read published marks, submit assignments, request leave, export your calendar, and manage your privacy.",
    roleId: "student",
    topics: [
      {
        id: "student-dashboard",
        title: "Student workspace & personal ledger",
        summary:
          "See your attendance percentage, published results count, active coursework, and today's classes in one place.",
        permissions: "Student (own linked profile only).",
        steps: [
          "Open Workspace (/platform).",
          "Check Subject-wise attendance bars to see where you stand in each class.",
          "Review Recently published results—draft or unapproved marks are strictly hidden.",
          "Check Assignments & deadlines and Today's schedule & notices."
        ],
        outcome:
          "You always know what class is next, what is due soon, and how your attendance is tracking.",
        tryItHref: "/platform",
        tryItLabel: "Open My workspace",
        keywords: ["student dashboard", "attendance", "results", "courses", "today"],
        relatedIds: ["student-assignments", "student-profile"]
      },
      {
        id: "student-profile",
        title: "Personal profile, attendance & results",
        summary:
          "Inspect your roll number, enrolled group, attendance summary, published marks, and leave history.",
        permissions: "Student (own record only).",
        steps: [
          "From your dashboard, click 'Full profile' or open Students (/platform/students) and click your name.",
          "Review your overall attendance percentage, visible assessments, active assignments, and leave statuses.",
          "Open Attendance (/platform/attendance) to browse recorded sessions or Exams & marks (/platform/assessments) for all published results."
        ],
        outcome:
          "Every figure reflects your official, published academic record.",
        tryItHref: "/platform/students",
        tryItLabel: "Open My profile",
        keywords: ["profile", "roll number", "attendance history", "published marks", "grades"],
        relatedIds: ["shared-reports"]
      },
      {
        id: "student-assignments",
        title: "Viewing & submitting assignments",
        summary:
          "Read assignment instructions, check due dates, and submit text answers or external links.",
        permissions: "Student.",
        steps: [
          "Open Assignments (/platform/assignments).",
          "Find any published assignment and click 'Submit work'.",
          "Write your response in the text box and optionally paste a valid http:// or https:// link (for example, a document or project URL).",
          "Click 'Submit response'."
        ],
        outcome:
          "Your submission is recorded safely without uploading large files or risking unsafe links.",
        tryItHref: "/platform/assignments",
        tryItLabel: "Open Assignments",
        keywords: ["assignment", "submit", "deadline", "overdue", "link", "url", "homework"],
        relatedIds: ["shared-calendar"]
      },
      {
        id: "student-leaves",
        title: "Requesting leave & checking status",
        summary:
          "Submit absence requests ahead of time and watch for approval directly inside Scholia.",
        permissions: "Student.",
        steps: [
          "Open Leave requests (/platform/leaves).",
          "Choose your start date, end date, and a brief reason (at least 5 characters).",
          "Click 'Submit request'.",
          "Return to this page to track status: pending, approved, rejected, or cancelled."
        ],
        outcome:
          "Once approved, your leave automatically appears as 'Approved leave' on your teacher's attendance register for those dates.",
        tryItHref: "/platform/leaves",
        tryItLabel: "Open Leave requests",
        keywords: ["leave request", "absence", "pending", "approved", "rejected"],
        relatedIds: ["student-dashboard"]
      },
      {
        id: "student-consent",
        title: "Calendar export, notices & guardian consent",
        summary:
          "Export deadlines to your phone calendar, read official notices, and know how adult-student privacy works.",
        permissions: "Student.",
        steps: [
          "Open Calendar (/platform/calendar) and click 'Export .ics' to download events for Google Calendar, Apple Calendar, or Outlook.",
          "Open Notices (/platform/notices) to read school/college updates and click 'Mark read' when reviewed.",
          "For adult college students: when your institution enables consent policy, guardians cannot view your records until consent is explicitly granted. Contact your administrator to grant or revoke a link."
        ],
        outcome:
          "You stay organized across devices while maintaining clear privacy boundaries.",
        tryItHref: "/platform/calendar",
        tryItLabel: "Open Calendar",
        keywords: ["ics", "export calendar", "guardian consent", "adult student", "privacy"],
        relatedIds: ["shared-account", "parent-consent"]
      }
    ]
  },
  {
    id: "role-parent",
    navLabel: "Parent / Guardian",
    shortLabel: "Parent",
    title: "Parent / Guardian guide",
    intro:
      "Follow your linked child's attendance, published exam results, assignments, notices, and leave requests in a calm, private portal.",
    roleId: "parent",
    topics: [
      {
        id: "parent-dashboard",
        title: "Switching between linked children",
        summary:
          "If more than one child is linked to your account, switch between them from the top of your dashboard.",
        permissions: "Parent / Guardian (explicitly linked children only).",
        steps: [
          "Open Workspace (/platform).",
          "Use the 'Viewing linked child' dropdown at the top of the screen.",
          "Wait a moment while Scholia clears the previous child's cached view and loads the newly selected child's records."
        ],
        outcome:
          "Attendance, published results, assignments, schedule, and notices always match the child you selected—never mixing data between siblings.",
        tryItHref: "/platform",
        tryItLabel: "Open Family workspace",
        keywords: ["parent", "guardian", "switch child", "linked children", "siblings"],
        relatedIds: ["parent-consent"]
      },
      {
        id: "parent-monitoring",
        title: "Monitoring attendance, marks, assignments & notices",
        summary:
          "Stay informed about daily attendance and verified results without relying on informal messages.",
        permissions: "Parent / Guardian (read-only for academic records).",
        steps: [
          "Check Subject-wise attendance and overall Present/Absent counts right on your dashboard.",
          "Open Exams & marks (/platform/assessments) to view published results only (draft marks stay hidden).",
          "Open Assignments (/platform/assignments) to see coursework titles, instructions, and due dates.",
          "Open Timetable (/platform/timetable), Calendar (/platform/calendar), Notices (/platform/notices), or Reports (/platform/reports) for detailed schedules and printable summaries."
        ],
        outcome:
          "You see verified, official information directly from the institution.",
        tryItHref: "/platform/assessments",
        tryItLabel: "View published results",
        keywords: ["child attendance", "published marks", "assignments", "notices", "parent reports"],
        relatedIds: ["parent-leaves"]
      },
      {
        id: "parent-leaves",
        title: "Submitting & tracking leave requests",
        summary:
          "Request planned absence for a linked child and track approval status.",
        permissions: "Parent / Guardian.",
        steps: [
          "Open Leave requests (/platform/leaves).",
          "Select your linked child, choose the From and To dates, and enter a short reason (5+ characters).",
          "Click 'Submit request'.",
          "Track whether the teacher or HOD has approved or rejected the request right below the form."
        ],
        outcome:
          "Approved leaves notify teachers automatically inside the attendance register.",
        tryItHref: "/platform/leaves",
        tryItLabel: "Open Leave requests",
        keywords: ["parent leave", "child absence", "leave history"],
        relatedIds: ["parent-consent"]
      },
      {
        id: "parent-consent",
        title: "Guardian relationship & consent boundaries",
        summary:
          "Understand why a child might not appear in your portal.",
        permissions: "Parent / Guardian.",
        steps: [
          "Guardians only see students explicitly linked by an institution administrator.",
          "For adult college students, institutional policy can require active student consent before guardian access turns on.",
          "If a link is revoked, access stops immediately on the very next request."
        ],
        outcome:
          "Families stay connected while student privacy and legal consent boundaries remain strictly respected.",
        keywords: ["no linked children", "consent", "revoked", "guardian boundary", "privacy"],
        relatedIds: ["ts-missing-data"]
      }
    ]
  },
  {
    id: "shared-features",
    navLabel: "Shared features",
    shortLabel: "Shared",
    title: "Shared functionality & settings",
    intro:
      "Tools and preferences available across every role to make Scholia faster, more comfortable, and more secure.",
    topics: [
      {
        id: "shared-search",
        title: "Global search, keyboard shortcuts & pinned navigation",
        summary:
          "Jump directly to authorized students, cohorts, subjects, or notices from anywhere inside the workspace.",
        permissions: "All authenticated users (results respect your role scope).",
        steps: [
          "Click the Search button in the top bar or press Ctrl+K (Cmd+K on Mac).",
          "Type at least 2 characters (a name, roll number, subject, or notice title) and click a result to open it.",
          "Click the Star icon in the top bar to pin your current page under 'Pinned' in the left sidebar (up to 6 shortcuts).",
          "Recent pages appear automatically at the top of Workspace (/platform) and clear when you sign out."
        ],
        outcome:
          "Frequent tasks stay one click or keystroke away without cluttering the sidebar.",
        keywords: ["search", "ctrl+k", "cmd+k", "keyboard", "pin", "favorites", "recent"],
        relatedIds: ["shared-action-center"]
      },
      {
        id: "shared-action-center",
        title: "Action Center & notifications",
        summary:
          "Catch up on security reminders, marks awaiting review, leave requests, assignments, and notices in one bell menu.",
        permissions: "All authenticated users.",
        steps: [
          "Click the Bell icon in the top bar.",
          "Filter by All, Security, Marks, Leave, Work, or Notices.",
          "Click any item to jump straight to that screen and mark it read, or click 'Mark read' to clear the badge."
        ],
        outcome:
          "Unread counts stay scoped to your account and institution on your browser.",
        keywords: ["notifications", "bell", "action center", "unread", "alerts"],
        relatedIds: ["shared-search"]
      },
      {
        id: "shared-appearance",
        title: "Theme, motion & table density",
        summary:
          "Adjust Scholia's look and comfort to match your lighting, screen size, and motion sensitivity.",
        permissions: "All visitors and signed-in users (saved in your browser).",
        steps: [
          "Click the Sun / Moon icon in any top bar to toggle Light (Warm Ivory) and Dark (Evening Study) modes.",
          "For full display options, open Account & MFA (/platform/account) → Appearance & sound.",
          "Choose System default, Light, or Dark theme; Follow device / Reduce motion / Allow subtle transitions; and Comfortable or Compact table density."
        ],
        outcome:
          "Readable contrast, calmer animations, and tighter or roomier tables follow your preferences automatically.",
        tryItHref: "/platform/account",
        tryItLabel: "Open Appearance settings",
        keywords: ["dark mode", "light mode", "theme", "reduced motion", "compact", "density", "appearance"],
        relatedIds: ["shared-sound"]
      },
      {
        id: "shared-sound",
        title: "Optional interaction & scroll sounds",
        summary:
          "Opt in to gentle interface chimes and independent scroll-section cues—always muted by default.",
        permissions: "All visitors and signed-in users.",
        steps: [
          "Click the Speaker icon in the top bar (or open Account & MFA → Appearance & sound).",
          "Toggle 'Interaction cues' on or off and drag its volume slider independently.",
          "Toggle 'Scroll section cues' separately for gentle homepage section cues with their own volume slider.",
          "Click 'Test sound' or 'Test cue' to unlock audio in your browser and verify playback.",
          "Unchecking either toggle mutes immediately. Sign-in, registration, password reset, and MFA actions stay strictly silent even when sound is turned on."
        ],
        outcome:
          "Tactile audio feedback is pleasant, subtle, non-repetitive, and completely under your control.",
        keywords: ["sound", "audio", "mute", "volume", "scroll cues", "chime", "silent"],
        relatedIds: ["ts-browser-audio"]
      },
      {
        id: "shared-reports",
        title: "Reports, CSV exports & Print / PDF",
        summary:
          "Preview role-scoped academic summaries, filter by date, download spreadsheet-safe CSVs, or print cleanly.",
        permissions: "All roles (available reports match your role).",
        steps: [
          "Open Reports (/platform/reports).",
          "Choose a report type (Student attendance, Class/batch attendance, Published results, Group published performance, Assignment completion, Leave management, or Institutional summary).",
          "Optionally filter by From date and To date.",
          "Click 'Download CSV' for a spreadsheet export (protected against spreadsheet formula injection) or 'Print / PDF' for a clean printable layout."
        ],
        outcome:
          "Consistent, auditable exports match the exact permissions and definitions shown on your dashboard.",
        tryItHref: "/platform/reports",
        tryItLabel: "Open Reports",
        keywords: ["reports", "csv", "export", "pdf", "print", "date filter"],
        relatedIds: ["admin-ops"]
      },
      {
        id: "shared-mfa",
        title: "Two-factor authentication (MFA) & recovery codes",
        summary:
          "Add an authenticator app (like Google Authenticator, Authy, or 1Password) for extra account protection. Mandatory for genuine institution administrators.",
        permissions: "All authenticated users (cannot be disabled by administrators when mandatory policy is active).",
        steps: [
          "Open Account & MFA (/platform/account) → Security & MFA.",
          "Click 'Set up authenticator app'.",
          "Scan the QR code (generated privately inside your browser—never sent to external services) or type the Base32 key into your authenticator app.",
          "Enter the 6-digit code shown in your app and click 'Confirm MFA'.",
          "Save all 8 one-time recovery codes shown once in a safe offline place. Each recovery code can only be used once.",
          "To move to a new phone later, enter your current password and click 'Rotate authenticator'."
        ],
        outcome:
          "Even if someone guesses your password, they cannot sign in without your phone's changing 6-digit code. Enabling MFA also revokes any other open sessions automatically.",
        tryItHref: "/platform/account",
        tryItLabel: "Open Security & MFA",
        keywords: ["mfa", "2fa", "totp", "authenticator", "qr code", "recovery codes", "rotate"],
        relatedIds: ["ts-mfa-problems", "shared-sessions"]
      },
      {
        id: "shared-password",
        title: "Changing & recovering your password",
        summary:
          "Keep passwords strong and recover access safely without automated email links.",
        permissions: "All authenticated users (change password); anyone with an admin-issued reset token (recovery).",
        steps: [
          "To change your password while signed in: open Account & MFA (/platform/account) → Security & MFA, enter your current password and a new password (10+ characters), then click 'Update password'. All other active sessions are signed out.",
          "If you forgot your password: ask your institution administrator to generate a short-lived single-use reset token from Users & roles → Reset token and deliver it privately.",
          "Open /reset-password, paste the token, choose a new password (10+ characters), confirm it, and submit."
        ],
        outcome:
          "Password resets revoke every previous session automatically so you can sign back in securely.",
        tryItHref: "/reset-password",
        tryItLabel: "Open Password recovery",
        keywords: ["password", "change password", "forgot password", "reset token", "10 characters"],
        relatedIds: ["admin-users-invites", "ts-wrong-credentials"]
      },
      {
        id: "shared-sessions",
        title: "Active sessions & signing out other devices",
        summary:
          "See every browser currently signed into your account and revoke any device you no longer recognize.",
        permissions: "All authenticated users.",
        steps: [
          "Open Account & MFA (/platform/account) → Active sessions.",
          "Check each browser name, start time, and expiry date. Your current browser is labeled 'Current'.",
          "Click 'Revoke' beside any single device, 'Sign out other sessions' to keep only this browser, or 'Revoke all sessions' to sign out everywhere."
        ],
        outcome:
          "Revoked sessions lose access immediately on their next request.",
        tryItHref: "/platform/account",
        tryItLabel: "Manage active sessions",
        keywords: ["sessions", "devices", "revoke", "sign out everywhere", "browser"],
        relatedIds: ["shared-mfa"]
      },
      {
        id: "shared-account",
        title: "Trust pages, pricing limits & contacting support",
        summary:
          "Find transparent privacy details, evaluation boundaries, bug reporting, and feature requests.",
        permissions: "Publicly accessible.",
        steps: [
          "Read Security (/security), Privacy (/privacy), and Terms (/terms) for plain-language details on essential cookies, zero tracking, and data governance.",
          "Open Pricing (/pricing) to review evaluation vs. proposed institutional plans—security, MFA, and RBAC are never paywalled.",
          "Open Contact & support (/contact) to prepare a structured email draft (bug report, feature suggestion, onboarding, privacy, or private security report). Drafts stay in your browser until you send them via your own email app."
        ],
        outcome:
          "You always have a direct, privacy-respecting channel to report issues or ask questions without pasting passwords or student data.",
        tryItHref: "/contact",
        tryItLabel: "Open Contact & support",
        keywords: ["privacy", "terms", "security", "pricing", "contact", "bug report", "feature suggestion"],
        relatedIds: ["ts-report-bug"]
      }
    ]
  },
  {
    id: "troubleshooting",
    navLabel: "Troubleshooting",
    shortLabel: "Fixes",
    title: "Troubleshooting & quick fixes",
    intro:
      "Plain-language answers for the most common sign-in, workspace, permission, audio, and mobile issues.",
    topics: [
      {
        id: "ts-wrong-credentials",
        title: "Incorrect email or password",
        summary: "Double-check which experience your credentials belong to before retrying.",
        permissions: "All users.",
        steps: [
          "Confirm there are no trailing spaces or typos in your email address.",
          "If you are using a Sample Workspace, sign in ONLY with the email and password you typed when creating it—not the fictional persona emails like ananya.mehta@scholia.example.",
          "Remember that password changes and resets require 10+ characters, while new sample workspaces and invitations require 12+ characters.",
          "If you forgot your password in a genuine institution, ask your administrator for a single-use reset token and redeem it at /reset-password."
        ],
        outcome: "If you still cannot sign in after 20 rapid attempts, pause for 15 minutes because auth rate limiting protects accounts from guessing.",
        tryItHref: "/reset-password",
        tryItLabel: "Password recovery",
        keywords: ["wrong password", "invalid credentials", "cannot login", "rate limit", "locked out"],
        relatedIds: ["gs-demo-personas", "shared-password"]
      },
      {
        id: "ts-wrong-workspace",
        title: "Signed into the wrong workspace or role",
        summary: "Make sure you are looking at the right institution before editing anything.",
        permissions: "All users.",
        steps: [
          "Check the institution name shown in the top header and the amber 'Sample workspace' bar.",
          "If you see the amber bar, you are inside a fictional sample sandbox—switch roles using 'View as' or sign out to reach a real institution.",
          "If you used the same email for both a sample workspace and a real invited account, sign-in strictly prefers your genuine non-sandbox institution account."
        ],
        outcome: "You can always verify your current name, email, institution, and role under Account & MFA → Profile.",
        keywords: ["wrong workspace", "sandbox vs real", "wrong role", "duplicate email"],
        relatedIds: ["gs-three-paths", "gs-role-switching"]
      },
      {
        id: "ts-missing-data",
        title: "Missing students, marks, assignments or linked children",
        summary: "Empty screens usually mean a record is still a draft, outside your scope, or not yet linked.",
        permissions: "All users.",
        steps: [
          "Students & Parents only see assessment marks AFTER an HOD or administrator sets the status to Published.",
          "Parents only see students explicitly linked by an administrator—and adult college students may require granted consent first.",
          "Teachers and HODs see only their assigned cohorts. Ask your administrator to confirm enrollment or assignments.",
          "On Reports, clear the From/To date filters if no rows appear."
        ],
        outcome: "Role-scoped empty states protect student privacy rather than signaling lost data.",
        keywords: ["empty", "missing data", "no students", "no marks", "no children", "blank"],
        relatedIds: ["parent-consent", "hod-approvals"]
      },
      {
        id: "ts-invitation-errors",
        title: "Invitation token invalid, used, or expired",
        summary: "Invitation links work once and expire after 24 hours to 7 days.",
        permissions: "Invited users & Administrators.",
        steps: [
          "Make sure you copied the entire token or link with no missing characters.",
          "Check whether the account was already activated—if so, go straight to /login instead of /register.",
          "If the token expired or was revoked, ask your administrator to open Users & roles → Invitations and click 'Regenerate' (or issue a new invitation)."
        ],
        outcome: "A regenerated link works immediately and automatically cancels the old link.",
        keywords: ["invite error", "token expired", "already used", "invalid token"],
        relatedIds: ["gs-invitations", "admin-users-invites"]
      },
      {
        id: "ts-expired-sandbox",
        title: "Expired sample workspace or capacity reached",
        summary: "Sample workspaces automatically expire after 7 days to keep hosting free and fast.",
        permissions: "Visitors & Evaluators.",
        steps: [
          "If you see 'This sample workspace has expired', open /register?mode=sample and create a fresh workspace.",
          "If sample workspace capacity is temporarily full, use the instant Public Demo at /demo—it runs in your browser with zero capacity limits—or try again later."
        ],
        outcome: "You can always explore all six roles immediately at /demo.",
        tryItHref: "/demo",
        tryItLabel: "Open instant demo",
        keywords: ["expired", "sandbox expired", "capacity full", "503"],
        relatedIds: ["gs-sample-lifecycle"]
      },
      {
        id: "ts-missing-permissions",
        title: "Unauthorized screen or missing menu items",
        summary: "Scholia hides and blocks routes that do not match your assigned role.",
        permissions: "All users.",
        steps: [
          "Confirm your active role in the top bar (or 'View as' bar inside a sample workspace).",
          "Use the Role Capability Matrix above to check whether your role includes that action.",
          "In a genuine institution, contact your administrator if your job responsibilities changed and you need updated role permissions."
        ],
        outcome: "Permissions are strictly enforced on the server for safety.",
        keywords: ["unauthorized", "403", "forbidden", "missing button", "missing menu", "permission"],
        relatedIds: ["admin-users-invites"]
      },
      {
        id: "ts-mfa-problems",
        title: "Authenticator code rejected or lost phone",
        summary: "Fix common 6-digit code mismatches or recover access safely.",
        permissions: "Users with MFA enabled.",
        steps: [
          "Check that your phone's date and time are set to 'Automatic'. Even a 1-minute clock drift causes TOTP codes to fail.",
          "Wait for the next fresh 6-digit code if you already tried the current code—Scholia blocks replaying the same code twice.",
          "If you lost your authenticator device, enter one of your saved 8 one-time recovery codes in the exact same MFA input field on /login.",
          "Once signed in, go to Account & MFA → Security & MFA and click 'Rotate authenticator' to link your new phone."
        ],
        outcome: "If you lost both your device and all recovery codes, contact your institution administrator (or the platform operator if you are the sole administrator).",
        keywords: ["mfa error", "totp", "code invalid", "lost phone", "clock drift", "recovery code"],
        relatedIds: ["shared-mfa"]
      },
      {
        id: "ts-browser-audio",
        title: "Interface sounds do not play on phone or browser",
        summary: "Modern browsers pause audio until you tap a button directly.",
        permissions: "All users.",
        steps: [
          "Click the Speaker icon in the top bar and confirm 'Interaction cues' or 'Scroll section cues' is checked and volume is above 0%.",
          "Tap 'Test sound' once—browsers require a direct click or tap to unlock audio.",
          "Check your device's hardware mute/silent switch and browser tab mute indicator.",
          "Remember that /login, /register, /reset-password, and MFA actions stay intentionally silent."
        ],
        outcome: "The live status line inside the sound popover confirms honestly whether audio played or was blocked by your browser.",
        keywords: ["no sound", "audio blocked", "safari", "iphone", "muted", "silent"],
        relatedIds: ["shared-sound"]
      },
      {
        id: "ts-connection",
        title: "Connection issues or expired session warning",
        summary: "Recover cleanly after sleep mode, Wi-Fi drops, or long idle periods.",
        permissions: "All users.",
        steps: [
          "If you see 'Your session expired', sign in again at /login to restore access.",
          "Click the Retry button shown inside any error state after checking your internet connection.",
          "If a marks sheet or form looks stuck, check your browser connection before closing the tab so unsaved edits are not lost."
        ],
        outcome: "Most transient errors clear automatically once connectivity returns.",
        keywords: ["offline", "network error", "connection", "session expired", "timeout"],
        relatedIds: ["gs-sign-in-out"]
      },
      {
        id: "ts-mobile",
        title: "Mobile & tablet tips",
        summary: "Use Scholia comfortably on phones from compact 320px screens up to tablets.",
        permissions: "All users.",
        steps: [
          "Tap the menu icon (three lines) in the top-left corner to open navigation inside the workspace.",
          "Wide tables (like reports, marks spreadsheets, and audit logs) scroll smoothly left-to-right inside their card without breaking the page.",
          "Use the Calendar '.ics' export to view upcoming exams and deadlines inside your phone's native calendar app.",
          "Rotate your phone sideways when editing large marks-entry spreadsheets if you prefer extra horizontal space."
        ],
        outcome: "Every screen adapts cleanly without forcing tiny desktop text onto a phone.",
        keywords: ["mobile", "phone", "tablet", "menu", "scroll table", "landscape", "zoom"],
        relatedIds: ["shared-appearance"]
      },
      {
        id: "ts-report-bug",
        title: "How to report a bug or contact support",
        summary: "Share helpful details without exposing private student records or passwords.",
        permissions: "All visitors and users.",
        steps: [
          "Open Contact & support (/contact?category=bug) for bugs, or choose Technical support / Feature suggestions.",
          "Include what you expected to happen, what actually happened, short steps to reproduce, and your device/browser.",
          "Never attach passwords, MFA secrets, recovery codes, reset tokens, or real student names/roll numbers.",
          "Click 'Open email draft' to send via your own email app, or copy the draft text directly."
        ],
        outcome: "Clear, privacy-safe reports help resolve issues quickly.",
        tryItHref: "/contact?category=bug",
        tryItLabel: "Report a bug",
        keywords: ["bug", "support", "contact", "feedback", "email", "help"],
        relatedIds: ["shared-account"]
      }
    ]
  }
];

export const GUIDE_FAQS: GuideFaq[] = [
  {
    id: "faq-demo-vs-sample",
    question: "What is the difference between the Public Demo and a Sample Workspace?",
    answer:
      "The Public Demo (/demo) opens immediately inside your browser with no email, no server calls, and resets whenever you reload. A Sample Workspace (/register?mode=sample) creates a private 7-day workspace with a real database, full features, and 6 switchable role personas so you can test workflows end-to-end.",
    sectionId: "getting-started"
  },
  {
    id: "faq-persona-emails",
    question: "Can I log in with ananya.mehta@scholia.example or other persona emails?",
    answer:
      "No. Those are fictional display labels inside your sample workspace—not independent login accounts or real inboxes. Sign in using the email and password you entered when creating your sample workspace, then switch personas with the 'View as' dropdown.",
    sectionId: "getting-started"
  },
  {
    id: "faq-hidden-marks",
    question: "Why can't students or parents see newly entered exam marks?",
    answer:
      "Marks stay hidden from students and parents until an HOD/Supervisor or Administrator moves the assessment through Approved and clicks 'Publish to students & parents'. Draft, submitted, and returned sheets remain strictly internal.",
    sectionId: "role-hod"
  },
  {
    id: "faq-attendance-math",
    question: "How does Scholia calculate attendance percentages?",
    answer:
      "Both Present and Late count as attended (with Late tracked separately). Cancelled sessions, draft registers, and Excused entries (including approved leave) are excluded from the denominator so percentages remain fair.",
    sectionId: "role-teacher"
  },
  {
    id: "faq-password-length",
    question: "Why does one screen ask for 12 characters and another for 10 characters?",
    answer:
      "New self-service Sample Workspaces and Invitation Activations enforce a 12-character minimum password for stronger first-time account security. Changing or resetting an existing account password and temporary admin-created passwords enforce a 10-character minimum.",
    sectionId: "shared-features"
  },
  {
    id: "faq-no-emails",
    question: "Why didn't I receive a password reset or invitation email?",
    answer:
      "Scholia intentionally avoids external automated email services to keep costs zero and minimize third-party data sharing. Administrators copy single-use invitation links and reset tokens directly from Users & roles and share them privately.",
    sectionId: "troubleshooting"
  },
  {
    id: "faq-sample-delete",
    question: "If I reset or delete my Sample Workspace, can it affect real school data?",
    answer:
      "No. Reset and delete actions are strictly locked on the server to temporary sandbox workspaces. Genuine institutions and permanent demonstration workspaces cannot be modified or removed from those controls.",
    sectionId: "getting-started"
  },
  {
    id: "faq-mfa-required",
    question: "Is authenticator MFA required for everyone?",
    answer:
      "Authenticator MFA is mandatory for administrators of genuine institutions (to protect real student records). Staff, students, and guardians can enable it optionally anytime under Account & MFA.",
    sectionId: "shared-features"
  }
];
