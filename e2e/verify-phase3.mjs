import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const distDir = path.join(repoRoot, "frontend", "dist");
const outDir = path.join(repoRoot, "output", "playwright");
fs.mkdirSync(outDir, { recursive: true });

const pwPrefix =
  process.env.PW_PREFIX ||
  path.join(
    process.env.USERPROFILE || "",
    ".gemini",
    "antigravity",
    "brain",
    "d6b47cc6-ec5c-421d-a03e-5c92c92ecda5",
    "scratch",
    "pw",
    "node_modules"
  );
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(pwPrefix, "playwright-core"));
const axeSource = fs.readFileSync(path.join(pwPrefix, "axe-core", "axe.min.js"), "utf8");
const mongoose = require(path.join(repoRoot, "backend", "node_modules", "mongoose"));

const { createApp } = await import(pathToFileURL(path.join(repoRoot, "backend", "dist", "app.js")).href);
const core = await import(pathToFileURL(path.join(repoRoot, "backend", "dist", "modules", "core", "models.js")).href);
const ops = await import(pathToFileURL(path.join(repoRoot, "backend", "dist", "modules", "operations", "models.js")).href);
const { hashPassword } = await import(pathToFileURL(path.join(repoRoot, "backend", "dist", "utilities", "crypto.js")).href);

const DB_URI = "mongodb://127.0.0.1:27099/scholia_phase3_e2e";
const PW = "DemoPass!2026";

await mongoose.connect(DB_URI);
await mongoose.connection.dropDatabase();

const hash = await hashPassword(PW);
const inst = await core.InstitutionModel.create({ name: "Northbridge Institute", code: "NBI-OS", type: "college", requireAdultGuardianConsent: true });
const year = await core.AcademicYearModel.create({ institutionId: inst._id, label: "2026-2027", startsOn: "2026-06-01", endsOn: "2027-04-30", isCurrent: true });
const dept = await core.DepartmentModel.create({ institutionId: inst._id, name: "Computer Science", code: "CS" });
const prog = await core.ProgrammeModel.create({ institutionId: inst._id, departmentId: dept._id, name: "B.Sc CS", code: "BSC-CS", durationTerms: 6 });
const batch = await core.AcademicGroupModel.create({ institutionId: inst._id, academicYearId: year._id, departmentId: dept._id, programmeId: prog._id, kind: "batch", label: "CS Sem 3 · Batch A", code: "CS3-A" });
const subj = await core.SubjectModel.create({ institutionId: inst._id, departmentId: dept._id, programmeId: prog._id, groupId: batch._id, name: "Data Structures", code: "CS-301", credits: 4 });

const [adminU, , teacherU, studentU] = await Promise.all([
  core.UserModel.create({ institutionId: inst._id, email: "admin@p3e2e.local", fullName: "Kavita Nair", passwordHash: hash, roles: ["administrator"] }),
  core.UserModel.create({ institutionId: inst._id, email: "hod@p3e2e.local", fullName: "Prof. Meenakshi Iyer", passwordHash: hash, roles: ["hod"] }),
  core.UserModel.create({ institutionId: inst._id, email: "teacher@p3e2e.local", fullName: "Sandeep Kulkarni", passwordHash: hash, roles: ["teacher"] }),
  core.UserModel.create({ institutionId: inst._id, email: "student@p3e2e.local", fullName: "Aarav Menon", passwordHash: hash, roles: ["student"] })
]);

const fac = await core.FacultyProfileModel.create({ institutionId: inst._id, userId: teacherU._id, fullName: "Sandeep Kulkarni", employeeCode: "FAC-104", designation: "Assistant Professor", departmentId: dept._id });
await core.TeachingAssignmentModel.create({ institutionId: inst._id, facultyId: fac._id, teacherUserId: teacherU._id, subjectId: subj._id, groupId: batch._id, academicYearId: year._id });

const [st1, st2] = await Promise.all([
  core.StudentProfileModel.create({ institutionId: inst._id, userId: studentU._id, fullName: "Aarav Menon", rollNo: "CS3-004", classLabel: batch.label, departmentId: dept._id, currentGroupId: batch._id, email: "student@p3e2e.local" }),
  core.StudentProfileModel.create({ institutionId: inst._id, fullName: "Ananya Rao", rollNo: "CS3-012", classLabel: batch.label, departmentId: dept._id, currentGroupId: batch._id })
]);

// Seed rich realistic operational records
await ops.TimetableEntryModel.create([
  { institutionId: inst._id, academicYearId: year._id, groupId: batch._id, subjectId: subj._id, facultyId: fac._id, teacherUserId: teacherU._id, dayOfWeek: 1, startMinutes: 540, endMinutes: 600, room: "Lab-204", effectiveFrom: "2026-06-01" },
  { institutionId: inst._id, academicYearId: year._id, groupId: batch._id, subjectId: subj._id, facultyId: fac._id, teacherUserId: teacherU._id, dayOfWeek: 3, startMinutes: 660, endMinutes: 720, room: "Room-108", effectiveFrom: "2026-06-01" }
]);
await ops.AttendanceSessionModel.create({
  institutionId: inst._id,
  academicYearId: year._id,
  groupId: batch._id,
  subjectId: subj._id,
  recordedByUserId: teacherU._id,
  date: "2026-12-27",
  periodLabel: "Lecture 1",
  status: "submitted",
  entries: [
    { studentId: st1._id, status: "present" },
    { studentId: st2._id, status: "absent" }
  ]
});
await ops.AssessmentModel.create({
  institutionId: inst._id,
  academicYearId: year._id,
  groupId: batch._id,
  subjectId: subj._id,
  createdByUserId: teacherU._id,
  title: "Mid-Semester Internal I",
  assessmentType: "internal",
  date: "2026-12-22",
  maxMarks: 50,
  passingMarks: 20,
  status: "published",
  publishedAt: new Date(),
  marks: [
    { studentId: st1._id, marksObtained: 44, attendanceState: "present" },
    { studentId: st2._id, marksObtained: 39, attendanceState: "present" }
  ]
});
await ops.AssignmentModel.create({
  institutionId: inst._id,
  groupId: batch._id,
  subjectId: subj._id,
  createdByUserId: teacherU._id,
  title: "Binary Trees & Traversals",
  instructions: "Submit clean pseudocode and time-complexity analysis for inorder, preorder, and postorder traversals.",
  dueDate: "2027-01-08",
  maxMarks: 20,
  status: "published"
});
await ops.LeaveRequestModel.create({
  institutionId: inst._id,
  studentId: st1._id,
  requestedByUserId: studentU._id,
  startDate: "2026-12-29",
  endDate: "2026-12-30",
  reason: "Scheduled dental procedure and recovery.",
  status: "pending"
});
await ops.NoticeModel.create({
  institutionId: inst._id,
  authorUserId: adminU._id,
  title: "Winter Term Academic Briefing",
  body: "Department coordinators will confirm practical lab timetables by Friday afternoon.",
  audienceType: "institution",
  priority: "important",
  pinned: true,
  status: "published",
  readByUserIds: []
});
await ops.HolidayEventModel.create({
  institutionId: inst._id,
  title: "Winter Reading Break",
  date: "2027-01-14",
  kind: "holiday"
});

const app = createApp({
  studentRepository: { findAll: async () => [], findById: async () => null, create: async () => { throw new Error(); }, updateById: async () => null, deleteById: async () => false },
  enableRateLimit: false,
  enableLegacyRoutes: false,
  isProduction: false
});
const apiServer = http.createServer(app);
await new Promise((r) => apiServer.listen(0, "127.0.0.1", r));
const apiPort = apiServer.address().port;

const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
const webServer = http.createServer((req, res) => {
  if ((req.url || "").startsWith("/api/")) {
    const proxy = http.request({ hostname: "127.0.0.1", port: apiPort, path: req.url, method: req.method, headers: req.headers }, (pr) => {
      res.writeHead(pr.statusCode || 500, pr.headers);
      pr.pipe(res);
    });
    req.pipe(proxy);
    return;
  }
  const urlPath = (req.url || "/").split("?")[0];
  let filePath = path.join(distDir, urlPath === "/" ? "index.html" : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) filePath = path.join(distDir, "index.html");
  res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});
await new Promise((r) => webServer.listen(0, "127.0.0.1", r));
const baseUrl = `http://127.0.0.1:${webServer.address().port}`;

const browser = await chromium.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: true });

async function runAxe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(() =>
    window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })
  );
  return { label, violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })) };
}

const report = { pageErrors: [], axeAudits: [], checks: {} };

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.pageErrors.push(e.message));

  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(outDir, "p3-login-portals-1440.png") });
  await page.getByLabel(/Email address/i).fill("admin@p3e2e.local");
  await page.getByLabel(/Password/i).fill(PW);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.waitForURL("**/platform", { timeout: 10000 });
  await page.waitForTimeout(450);

  for (const [route, file, label] of [
    ["/platform/attendance", "p3-attendance-1440.png", "Attendance"],
    ["/platform/timetable", "p3-timetable-1440.png", "Timetable"],
    ["/platform/assessments", "p3-assessments-1440.png", "Assessments"],
    ["/platform/assignments", "p3-assignments-1440.png", "Assignments"],
    ["/platform/leaves", "p3-leaves-1440.png", "Leaves"],
    ["/platform/notices", "p3-notices-1440.png", "Notices"],
    ["/platform/calendar", "p3-calendar-1440.png", "Calendar"],
    [`/platform/students/${st1._id}`, "p3-student-workspace-1440.png", "Student Workspace"],
    ["/platform/account", "p3-account-mfa-1440.png", "Account & MFA"]
  ]) {
    await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, file) });
    if (["Attendance", "Assessments", "Notices", "Student Workspace"].includes(label)) {
      report.axeAudits.push(await runAxe(page, label));
    }
  }

  // Test Ctrl+K command palette search
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(200);
  await page.locator("#cmd-search-input").fill("Aarav");
  await page.waitForTimeout(350);
  report.checks.ctrlKFoundStudent = await page.getByRole("dialog").getByText("Aarav Menon").isVisible();
  await page.screenshot({ path: path.join(outDir, "p3-command-palette-1440.png") });
  await page.keyboard.press("Escape");

  // Mobile Attendance check (390px)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/platform/attendance`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  report.checks.mobileAttendanceOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await page.screenshot({ path: path.join(outDir, "p3-attendance-mobile-390.png") });

  fs.writeFileSync(path.join(outDir, "verify-phase3-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  webServer.close();
  apiServer.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
