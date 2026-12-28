import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const distDir = path.join(repoRoot, "frontend", "dist");
const outDir = path.join(repoRoot, "output", "playwright");
fs.mkdirSync(outDir, { recursive: true });

// Resolve playwright-core and axe-core from scratch runner or local node_modules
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

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".woff2": "font/woff2"
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || "/").split("?")[0];
      let filePath = path.join(distDir, urlPath === "/" ? "index.html" : urlPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, "index.html");
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function runAxe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const results = await page.evaluate(async () => {
    return await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
      }
    });
  });
  return {
    label,
    violations: results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.length,
      sampleTarget: v.nodes[0]?.target?.join(" ") || ""
    }))
  };
}

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 }
];

const chromePaths = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
];
const executablePath = chromePaths.find((p) => fs.existsSync(p));
if (!executablePath) {
  throw new Error("No local Chrome or Edge binary found.");
}

const { server, url } = await startStaticServer();
const browser = await chromium.launch({
  executablePath,
  headless: true
});

const report = {
  url,
  executablePath,
  consoleErrors: [],
  pageErrors: [],
  overflowChecks: [],
  axeAudits: [],
  interactions: {}
};

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    colorScheme: "light"
  });
  const page = await context.newPage();

  page.on("console", (msg) => {
    if (msg.type() === "error") report.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    report.pageErrors.push(err.message);
  });

  // 1. Load Landing Page (Light)
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, "landing-desktop-1440-light.png"), fullPage: true });
  await page.screenshot({ path: path.join(outDir, "landing-hero-1440-light.png"), fullPage: false });

  report.axeAudits.push(await runAxe(page, "Landing (Light)"));

  // Check interactions on landing
  await page.getByRole("tab", { name: /College hierarchy/i }).click();
  await page.getByText(/Northbridge Institute of Studies/i).waitFor({ state: "visible", timeout: 4000 });
  report.interactions.collegeHierarchySwitched = true;

  await page.getByRole("tab", { name: /Parent/i }).click();
  await page.getByText(/Linked children only/i).waitFor({ state: "visible", timeout: 4000 });
  report.interactions.parentWorkspaceSwitched = true;

  await page.getByRole("button", { name: /Meera Menon/i }).click();
  await page.getByText(/SCH-07B-11/i).waitFor({ state: "visible", timeout: 4000 });
  report.interactions.familyChildSwitched = true;

  // Switch to Dark Mode and scroll to top for hero dark capture
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole("button", { name: /Switch to dark theme/i }).click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outDir, "landing-desktop-1440-dark.png"), fullPage: false });
  report.axeAudits.push(await runAxe(page, "Landing (Dark)"));

  // Switch back to Light Mode
  await page.getByRole("button", { name: /Switch to light theme/i }).click();
  await page.waitForTimeout(250);

  // 2. Responsive overflow sweep across all 10 required viewports on Landing
  for (const vp of VIEWPORTS) {
    await page.setViewportSize(vp);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    }));
    report.overflowChecks.push({
      route: "/",
      viewport: `${vp.width}x${vp.height}`,
      overflow: metrics.scrollWidth > metrics.innerWidth,
      scrollWidth: metrics.scrollWidth,
      innerWidth: metrics.innerWidth
    });
  }

  // Capture representative tablet and mobile landing screenshots
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(outDir, "landing-tablet-768.png"), fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(outDir, "landing-mobile-390.png"), fullPage: false });

  // Test mobile drawer open & Escape close
  await page.getByRole("button", { name: /Open navigation menu/i }).click();
  await page.waitForTimeout(150);
  report.interactions.mobileMenuOpened = await page.locator("#mobile-landing-nav").isVisible();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  report.interactions.mobileMenuClosedOnEscape = !(await page
    .locator("#mobile-landing-nav")
    .isVisible());

  // 3. Test Sample Mode Dashboard + Student CRUD flow
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => {
    window.localStorage.setItem("scholia-sample-mode", "true");
  });
  await page.goto(`${url}/app`, { waitUntil: "networkidle" });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outDir, "dashboard-desktop-1440.png"), fullPage: false });
  report.axeAudits.push(await runAxe(page, "Dashboard (Sample Mode)"));

  // Check overflow on /students across key mobile + tablet + desktop viewports
  await page.goto(`${url}/students`, { waitUntil: "networkidle" });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outDir, "students-desktop-1440.png"), fullPage: false });
  report.axeAudits.push(await runAxe(page, "Students List (Desktop)"));

  for (const vp of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 }
  ]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(150);
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth
    }));
    report.overflowChecks.push({
      route: "/students",
      viewport: `${vp.width}x${vp.height}`,
      overflow: metrics.scrollWidth > metrics.innerWidth,
      scrollWidth: metrics.scrollWidth,
      innerWidth: metrics.innerWidth
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(outDir, "students-mobile-390.png"), fullPage: false });

  // Create student via /add and verify in list + delete via native <dialog>
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${url}/add`, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  report.axeAudits.push(await runAxe(page, "Add Student Form"));

  await page.getByLabel(/Full name/i).fill("Diya Verma");
  await page.getByLabel(/Roll number/i).fill("SCH-09C-31");
  await page.getByLabel(/Class, section, or batch/i).fill("Grade 9 - C");
  await page.getByLabel(/Email address/i).fill("diya.verma@example.edu");
  await page.getByRole("button", { name: /Save student/i }).click();
  await page.waitForURL("**/students");
  await page.waitForTimeout(300);
  report.interactions.studentCreated = await page.getByText("Diya Verma").first().isVisible();

  // Delete newly created student via native dialog
  await page.getByRole("button", { name: /Delete Diya Verma/i }).click();
  await page.waitForTimeout(200);
  report.interactions.deleteDialogVisible = await page.locator("dialog[open]").isVisible();
  await page.getByRole("button", { name: /Delete student/i }).click();
  await page.waitForTimeout(350);
  report.interactions.studentDeleted =
    (await page.locator("main table").getByText("Diya Verma").count()) === 0;

  // Save JSON report
  fs.writeFileSync(path.join(outDir, "verify-report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.close();
}
