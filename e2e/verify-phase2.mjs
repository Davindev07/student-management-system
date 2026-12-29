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
const models = await import(pathToFileURL(path.join(repoRoot, "backend", "dist", "modules", "core", "models.js")).href);
const { hashPassword } = await import(pathToFileURL(path.join(repoRoot, "backend", "dist", "utilities", "crypto.js")).href);

const DB_URI = "mongodb://127.0.0.1:27099/scholia_phase2_e2e";
const PW = "DemoPass!2026";

await mongoose.connect(DB_URI);
await mongoose.connection.dropDatabase();

const hash = await hashPassword(PW);
const inst = await models.InstitutionModel.create({
  name: "Northbridge Institute of Studies",
  code: "NBI-DEMO",
  type: "college",
  requireAdultGuardianConsent: true
});
const year = await models.AcademicYearModel.create({
  institutionId: inst._id,
  label: "2026-2027",
  startsOn: "2026-06-01",
  endsOn: "2027-04-30",
  isCurrent: true
});
const dept = await models.DepartmentModel.create({
  institutionId: inst._id,
  name: "Computer Science",
  code: "CS"
});
const prog = await models.ProgrammeModel.create({
  institutionId: inst._id,
  departmentId: dept._id,
  name: "B.Sc Computer Science",
  code: "BSC-CS",
  durationTerms: 6
});
const batch = await models.AcademicGroupModel.create({
  institutionId: inst._id,
  academicYearId: year._id,
  departmentId: dept._id,
  programmeId: prog._id,
  kind: "batch",
  label: "B.Sc CS · Sem 3 · Batch A",
  code: "CS3-A"
});
const subj = await models.SubjectModel.create({
  institutionId: inst._id,
  departmentId: dept._id,
  programmeId: prog._id,
  groupId: batch._id,
  name: "Data Structures & Algorithms",
  code: "CS-301",
  credits: 4
});

const [adminU, , hodU, teacherU, studentU, parentU] = await Promise.all([
  models.UserModel.create({ institutionId: inst._id, email: "admin@e2e.local", fullName: "Kavita Nair", passwordHash: hash, roles: ["administrator"] }),
  models.UserModel.create({ institutionId: inst._id, email: "principal@e2e.local", fullName: "Dr. Arvind Rao", passwordHash: hash, roles: ["principal"] }),
  models.UserModel.create({ institutionId: inst._id, email: "hod@e2e.local", fullName: "Prof. Meenakshi Iyer", passwordHash: hash, roles: ["hod"] }),
  models.UserModel.create({ institutionId: inst._id, email: "teacher@e2e.local", fullName: "Sandeep Kulkarni", passwordHash: hash, roles: ["teacher"] }),
  models.UserModel.create({ institutionId: inst._id, email: "student@e2e.local", fullName: "Aarav Menon", passwordHash: hash, roles: ["student"] }),
  models.UserModel.create({ institutionId: inst._id, email: "parent@e2e.local", fullName: "Priya Menon", passwordHash: hash, roles: ["parent"] })
]);

await models.DepartmentModel.updateOne({ _id: dept._id }, { $set: { hodUserId: hodU._id } });

const fac = await models.FacultyProfileModel.create({
  institutionId: inst._id,
  userId: teacherU._id,
  fullName: "Sandeep Kulkarni",
  employeeCode: "FAC-104",
  designation: "Assistant Professor",
  departmentId: dept._id,
  email: "teacher@e2e.local"
});
await models.TeachingAssignmentModel.create({
  institutionId: inst._id,
  facultyId: fac._id,
  teacherUserId: teacherU._id,
  subjectId: subj._id,
  groupId: batch._id,
  academicYearId: year._id
});
const [st1, st2] = await Promise.all([
  models.StudentProfileModel.create({
    institutionId: inst._id,
    userId: studentU._id,
    fullName: "Aarav Menon",
    rollNo: "CS3-004",
    classLabel: batch.label,
    departmentId: dept._id,
    currentGroupId: batch._id,
    email: "student@e2e.local",
    isAdult: false
  }),
  models.StudentProfileModel.create({
    institutionId: inst._id,
    fullName: "Meera Menon",
    rollNo: "CS3-011",
    classLabel: batch.label,
    departmentId: dept._id,
    currentGroupId: batch._id,
    isAdult: true
  })
]);
await Promise.all([
  models.GuardianLinkModel.create({
    institutionId: inst._id,
    guardianUserId: parentU._id,
    studentId: st1._id,
    relationship: "mother",
    consentStatus: "not_required",
    status: "active",
    verifiedByUserId: adminU._id
  }),
  models.GuardianLinkModel.create({
    institutionId: inst._id,
    guardianUserId: parentU._id,
    studentId: st2._id,
    relationship: "mother",
    consentStatus: "granted",
    status: "active",
    verifiedByUserId: adminU._id
  })
]);

// Start Express API + same-origin proxy server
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
    const proxy = http.request(
      { hostname: "127.0.0.1", port: apiPort, path: req.url, method: req.method, headers: req.headers },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
        proxyRes.pipe(res);
      }
    );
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

const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const browser = await chromium.launch({ executablePath: chromePath, headless: true });

async function runAxe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const r = await page.evaluate(() =>
    window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })
  );
  return { label, violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })) };
}

async function login(page, email) {
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await page.getByLabel(/Email address/i).fill(email);
  await page.getByLabel(/Password/i).fill(PW);
  await page.getByRole("button", { name: /Sign in/i }).click();
  await page.waitForURL("**/platform", { timeout: 10000 });
  await page.waitForTimeout(450);
}

const report = { consoleErrors: [], pageErrors: [], axeAudits: [], checks: {} };

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") report.consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => report.pageErrors.push(e.message));

  // Login screen
  await page.goto(`${baseUrl}/login`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, "p2-login-1440.png") });
  report.axeAudits.push(await runAxe(page, "Login"));

  // Administrator journey
  await login(page, "admin@e2e.local");
  await page.screenshot({ path: path.join(outDir, "p2-admin-1440.png") });
  report.axeAudits.push(await runAxe(page, "Admin Workspace"));

  for (const [sub, file, label] of [
    ["institution", "p2-institution-1440.png", "Institution"],
    ["academics", "p2-academics-1440.png", "Academics"],
    ["users", "p2-users-1440.png", "Users"],
    ["students", "p2-students-1440.png", "Students"],
    ["faculty", "p2-faculty-1440.png", "Faculty"],
    ["guardians", "p2-guardians-1440.png", "Guardians"],
    ["audit", "p2-audit-1440.png", "Audit"]
  ]) {
    await page.goto(`${baseUrl}/platform/${sub}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(outDir, file) });
    if (sub === "users" || sub === "students") {
      report.axeAudits.push(await runAxe(page, label));
    }
  }

  // Mobile admin check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${baseUrl}/platform`, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  report.checks.adminMobileOverflow = mobileOverflow;
  await page.screenshot({ path: path.join(outDir, "p2-admin-mobile-390.png") });
  await page.setViewportSize({ width: 1440, height: 900 });

  // Logout & Principal
  await page.getByRole("button", { name: /Sign out/i }).click();
  await page.waitForURL("**/login");
  await login(page, "principal@e2e.local");
  await page.screenshot({ path: path.join(outDir, "p2-principal-1440.png") });
  await page.goto(`${baseUrl}/platform/users`, { waitUntil: "networkidle" });
  report.checks.principalDeniedUsersPage = await page.getByText(/Access restricted/i).isVisible();

  // HOD
  await page.getByRole("button", { name: /Sign out/i }).click();
  await page.waitForURL("**/login");
  await login(page, "hod@e2e.local");
  await page.screenshot({ path: path.join(outDir, "p2-hod-1440.png") });

  // Teacher
  await page.getByRole("button", { name: /Sign out/i }).click();
  await page.waitForURL("**/login");
  await login(page, "teacher@e2e.local");
  await page.screenshot({ path: path.join(outDir, "p2-teacher-1440.png") });

  // Student
  await page.getByRole("button", { name: /Sign out/i }).click();
  await page.waitForURL("**/login");
  await login(page, "student@e2e.local");
  await page.screenshot({ path: path.join(outDir, "p2-student-1440.png") });

  // Parent with linked children switcher
  await page.getByRole("button", { name: /Sign out/i }).click();
  await page.waitForURL("**/login");
  await login(page, "parent@e2e.local");
  await page.getByRole("button", { name: /Meera Menon/i }).click();
  await page.waitForTimeout(200);
  report.checks.parentChildSwitched = await page.getByText(/CS3-011/i).isVisible();
  await page.screenshot({ path: path.join(outDir, "p2-parent-1440.png") });

  fs.writeFileSync(path.join(outDir, "verify-phase2-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  webServer.close();
  apiServer.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
