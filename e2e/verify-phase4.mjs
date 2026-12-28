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

const DB_URI = "mongodb://127.0.0.1:27099/scholia_phase4_e2e";
const PW = "DemoPass!2026";
const today = new Date().toISOString().slice(0, 10);
const jsDay = new Date().getDay();
const dow = jsDay === 0 ? 7 : jsDay;

await mongoose.connect(DB_URI);
await mongoose.connection.dropDatabase();

const hash = await hashPassword(PW);
const inst = await core.InstitutionModel.create({
  name: "Northbridge Institute",
  code: "NBI-OS",
  type: "college",
  requireAdultGuardianConsent: true
});
const year = await core.AcademicYearModel.create({
  institutionId: inst._id,
  label: "2026-2027",
  startsOn: "2026-06-01",
  endsOn: "2027-04-30",
  isCurrent: true
});

const [adminU, principalU, hodU, teacherU, studentU, parentU] = await Promise.all([
  core.UserModel.create({ institutionId: inst._id, email: "admin@p4e2e.local", fullName: "Kavita Nair", passwordHash: hash, roles: ["administrator"] }),
  core.UserModel.create({ institutionId: inst._id, email: "principal@p4e2e.local", fullName: "Dr. Vikram Joshi", passwordHash: hash, roles: ["principal"] }),
  core.UserModel.create({ institutionId: inst._id, email: "hod@p4e2e.local", fullName: "Prof. Meenakshi Iyer", passwordHash: hash, roles: ["hod"] }),
  core.UserModel.create({ institutionId: inst._id, email: "teacher@p4e2e.local", fullName: "Sandeep Kulkarni", passwordHash: hash, roles: ["teacher"] }),
  core.UserModel.create({ institutionId: inst._id, email: "student@p4e2e.local", fullName: "Aarav Menon", passwordHash: hash, roles: ["student"] }),
  core.UserModel.create({ institutionId: inst._id, email: "parent@p4e2e.local", fullName: "Radhika Menon", passwordHash: hash, roles: ["parent"] })
]);

const dept = await core.DepartmentModel.create({ institutionId: inst._id, name: "Computer Science", code: "CS", hodUserId: hodU._id });
const prog = await core.ProgrammeModel.create({ institutionId: inst._id, departmentId: dept._id, name: "B.Sc CS", code: "BSC-CS", durationTerms: 6 });
const batchA = await core.AcademicGroupModel.create({ institutionId: inst._id, academicYearId: year._id, departmentId: dept._id, programmeId: prog._id, kind: "batch", label: "CS Sem 3 · Batch A", code: "CS3-A", coordinatorUserId: hodU._id });
const batchB = await core.AcademicGroupModel.create({ institutionId: inst._id, academicYearId: year._id, departmentId: dept._id, programmeId: prog._id, kind: "batch", label: "CS Sem 5 · Batch B", code: "CS5-B", coordinatorUserId: hodU._id });
const subj = await core.SubjectModel.create({ institutionId: inst._id, departmentId: dept._id, programmeId: prog._id, groupId: batchA._id, name: "Data Structures", code: "CS-301", credits: 4 });

const fac = await core.FacultyProfileModel.create({ institutionId: inst._id, userId: teacherU._id, fullName: "Sandeep Kulkarni", employeeCode: "FAC-104", designation: "Assistant Professor", departmentId: dept._id });
await core.TeachingAssignmentModel.create({ institutionId: inst._id, facultyId: fac._id, teacherUserId: teacherU._id, subjectId: subj._id, groupId: batchA._id, academicYearId: year._id });

const [st1, st2, st3] = await Promise.all([
  core.StudentProfileModel.create({ institutionId: inst._id, userId: studentU._id, fullName: "Aarav Menon", rollNo: "CS3-004", classLabel: batchA.label, departmentId: dept._id, currentGroupId: batchA._id, email: "student@p4e2e.local" }),
  core.StudentProfileModel.create({ institutionId: inst._id, fullName: "Ananya Rao", rollNo: "CS3-012", classLabel: batchA.label, departmentId: dept._id, currentGroupId: batchA._id }),
  core.StudentProfileModel.create({ institutionId: inst._id, fullName: "Rohan Deshmukh", rollNo: "CS5-008", classLabel: batchB.label, departmentId: dept._id, currentGroupId: batchB._id })
]);

await core.GuardianLinkModel.create([
  { institutionId: inst._id, guardianUserId: parentU._id, studentId: st1._id, relationship: "mother", status: "active", consentStatus: "granted", verifiedByUserId: adminU._id },
  { institutionId: inst._id, guardianUserId: parentU._id, studentId: st2._id, relationship: "guardian", status: "active", consentStatus: "granted", verifiedByUserId: adminU._id }
]);

await ops.TimetableEntryModel.create({
  institutionId: inst._id, academicYearId: year._id, groupId: batchA._id, subjectId: subj._id,
  facultyId: fac._id, teacherUserId: teacherU._id, dayOfWeek: dow, startMinutes: 540, endMinutes: 600,
  room: "Lab-204", effectiveFrom: "2026-06-01"
});

await ops.AttendanceSessionModel.create([
  {
    institutionId: inst._id, academicYearId: year._id, groupId: batchA._id, subjectId: subj._id,
    recordedByUserId: teacherU._id, date: "2026-12-24", periodLabel: "Lecture 1", status: "submitted",
    entries: [{ studentId: st1._id, status: "present" }, { studentId: st2._id, status: "present" }]
  },
  {
    institutionId: inst._id, academicYearId: year._id, groupId: batchA._id, subjectId: subj._id,
    recordedByUserId: teacherU._id, date: "2026-12-26", periodLabel: "Lecture 1", status: "submitted",
    entries: [{ studentId: st1._id, status: "present" }, { studentId: st2._id, status: "absent" }]
  },
  {
    institutionId: inst._id, academicYearId: year._id, groupId: batchB._id, subjectId: subj._id,
    recordedByUserId: teacherU._id, date: "2026-12-26", periodLabel: "Lecture 2", status: "submitted",
    entries: [{ studentId: st3._id, status: "absent" }]
  }
]);

await ops.AssessmentModel.create([
  {
    institutionId: inst._id, academicYearId: year._id, groupId: batchA._id, subjectId: subj._id,
    createdByUserId: teacherU._id, title: "Mid-Semester Internal I", assessmentType: "internal",
    date: "2026-12-22", maxMarks: 50, passingMarks: 20, status: "published", publishedAt: new Date(),
    marks: [{ studentId: st1._id, marksObtained: 44, attendanceState: "present" }, { studentId: st2._id, marksObtained: 39, attendanceState: "present" }]
  },
  {
    institutionId: inst._id, academicYearId: year._id, groupId: batchA._id, subjectId: subj._id,
    createdByUserId: teacherU._id, title: "Practical Lab Review", assessmentType: "practical",
    date: today, maxMarks: 25, passingMarks: 10, status: "submitted",
    marks: [{ studentId: st1._id, marksObtained: 22, attendanceState: "present" }, { studentId: st2._id, marksObtained: 19, attendanceState: "present" }]
  }
]);

await ops.AssignmentModel.create({
  institutionId: inst._id, groupId: batchA._id, subjectId: subj._id, createdByUserId: teacherU._id,
  title: "Balanced BST Implementation", instructions: "Submit link to your writeup.", dueDate: "2027-01-10", maxMarks: 20, status: "published"
});

await ops.LeaveRequestModel.create({
  institutionId: inst._id, studentId: st2._id, requestedByUserId: parentU._id,
  startDate: "2026-12-29", endDate: "2026-12-30", reason: "Family travel", status: "pending"
});

await ops.NoticeModel.create({
  institutionId: inst._id, authorUserId: principalU._id, title: "Winter Term Academic Schedule",
  body: "All practical reviews conclude prior to January 15.", audienceType: "institution",
  priority: "important", pinned: true, status: "published", readByUserIds: []
});

const apiApp = createApp({
  studentRepository: { findAll: async () => [], findById: async () => null, create: async () => { throw new Error("unused"); }, updateById: async () => null, deleteById: async () => false },
  enableRateLimit: false,
  allowedOrigin: "http://127.0.0.1:4194"
});

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
  ".woff2": "font/woff2"
};

const apiServer = apiApp.listen(0, "127.0.0.1");
await new Promise((r) => apiServer.once("listening", r));
const apiPort = apiServer.address().port;

const webServer = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  if (url.pathname.startsWith("/api/")) {
    const proxy = http.request({
      host: "127.0.0.1", port: apiPort, path: url.pathname + url.search,
      method: req.method, headers: req.headers
    }, (pRes) => {
      res.writeHead(pRes.statusCode || 500, pRes.headers);
      pRes.pipe(res);
    });
    req.pipe(proxy);
    return;
  }
  const safePath = path.normalize(url.pathname).replace(/^(\.\.(\/|\\|$))+/, "");
  let filePath = path.join(distDir, safePath === "/" ? "index.html" : safePath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, "index.html");
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});
webServer.listen(4194, "127.0.0.1");
await new Promise((r) => webServer.once("listening", r));

const BASE = "http://127.0.0.1:4194";
const chromeCandidates = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
].filter(Boolean);
const executablePath = chromeCandidates.find((p) => fs.existsSync(p));
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const pageErrors = [];
const axeAudits = [];
const overflowChecks = [];

async function runAxe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const res = await page.evaluate(() => window.axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag22aa"] }));
  axeAudits.push({ label, violations: res.violations.map((v) => ({ id: v.id, impact: v.impact, count: v.nodes.length })) });
}

async function checkOverflow(page, label, width, height = 900) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(150);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  overflowChecks.push({ label, width, overflow: ov });
}

async function loginAs(page, email) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByLabel(/Email/i).fill(email);
  await page.getByLabel(/Password/i).fill(PW);
  await page.getByRole("button", { name: /^Sign in$/i }).click();
  await page.waitForURL("**/platform", { timeout: 15000 });
  await page.waitForSelector('text=Metric definitions:', { timeout: 15000 });
  await page.waitForTimeout(250);
}

// 1. Public Landing + Responsive Checks (320 -> 1920)
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push(`landing: ${e.message}`));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, "p4-landing-header-1440.png") });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, "p4-landing-footer-1440.png") });
  await runAxe(page, "Landing");
  for (const w of [320, 390, 768, 1280, 1440, 1920]) {
    await checkOverflow(page, "Landing", w);
  }
  await page.setViewportSize({ width: 320, height: 740 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(outDir, "p4-landing-mobile-320.png") });
  await ctx.close();
}

// 2. Isolated Interactive Public Demo (/demo) — verify zero /api/ calls!
let demoApiCalls = 0;
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push(`demo: ${e.message}`));
  page.on("request", (req) => { if (req.url().includes("/api/v1/")) demoApiCalls += 1; });
  await page.goto(`${BASE}/demo`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, "p4-demo-1440.png") });
  await runAxe(page, "Public Demo");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(outDir, "p4-demo-mobile-390.png") });
  await ctx.close();
}

// 3. All 6 Real Authenticated Role Dashboards + Reports + Marks Spreadsheet + Local QR MFA
const roles = [
  ["admin@p4e2e.local", "p4-dash-admin-1440.png", "Admin Dashboard"],
  ["principal@p4e2e.local", "p4-dash-principal-1440.png", "Principal Dashboard"],
  ["hod@p4e2e.local", "p4-dash-hod-1440.png", "HOD Dashboard"],
  ["teacher@p4e2e.local", "p4-dash-teacher-1440.png", "Teacher Dashboard"],
  ["student@p4e2e.local", "p4-dash-student-1440.png", "Student Dashboard"],
  ["parent@p4e2e.local", "p4-dash-parent-1440.png", "Parent Dashboard"]
];

let marksShowsRealNames = false;
let mfaQrRendered = false;

for (const [email, file, label] of roles) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => pageErrors.push(`${label}: ${e.message}`));
  await loginAs(page, email);
  await page.screenshot({ path: path.join(outDir, file) });
  if (label === "Admin Dashboard" || label === "Parent Dashboard") {
    await runAxe(page, label);
  }
  if (email === "admin@p4e2e.local") {
    await page.goto(`${BASE}/platform/reports`, { waitUntil: "networkidle" });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, "p4-reports-1440.png") });
    await runAxe(page, "Reports");

    await page.goto(`${BASE}/platform/account`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: /Set up authenticator app/i }).click();
    await page.waitForSelector('img[alt*="QR code"]', { timeout: 5000 });
    mfaQrRendered = true;
    await page.screenshot({ path: path.join(outDir, "p4-account-mfa-qr-1440.png") });
  }
  if (email === "teacher@p4e2e.local") {
    await page.goto(`${BASE}/platform/assessments`, { waitUntil: "networkidle" });
    await page.waitForTimeout(350);
    const bodyText = await page.textContent("body");
    marksShowsRealNames = Boolean(bodyText?.includes("Aarav Menon") && bodyText?.includes("CS3-004"));
    await page.screenshot({ path: path.join(outDir, "p4-marks-spreadsheet-1440.png") });
    await runAxe(page, "Assessments");
  }
  await ctx.close();
}

await browser.close();
webServer.close();
apiServer.close();
await mongoose.disconnect();

console.log(JSON.stringify({
  pageErrors,
  axeAudits,
  overflowChecks,
  checks: {
    demoApiCalls,
    marksShowsRealNames,
    mfaQrRendered
  }
}, null, 2));
