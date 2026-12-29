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
let axePath = null;
try {
  axePath = require.resolve("axe-core", { paths: [pwPrefix] });
} catch {
  axePath = null;
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json"
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath.startsWith("/api/v1/")) {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { code: "UNAUTHENTICATED", message: "No session" } }));
    return;
  }
  const candidate = path.join(distDir, urlPath === "/" ? "index.html" : urlPath);
  const filePath =
    fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(distDir, "index.html");
  const ext = path.extname(filePath);
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}`;

const ROUTES = [
  "/",
  "/developer",
  "/contact",
  "/pricing",
  "/register",
  "/privacy",
  "/terms",
  "/security",
  "/help",
  "/demo",
  "/login"
];

let browser;
const report = {
  pageErrors: [],
  overflowFailures: [],
  seoChecks: {},
  axeViolations: {},
  demoApiCalls: 0,
  screenshots: []
};

try {
  const sysChrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const launchOpts = { headless: true };
  if (fs.existsSync(sysChrome)) launchOpts.executablePath = sysChrome;
  browser = await chromium.launch(launchOpts);
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  let trackingDemo = false;
  page.on("pageerror", (err) => report.pageErrors.push(err.message));
  page.on("request", (req) => {
    if (trackingDemo && req.url().includes("/api/v1/")) {
      report.demoApiCalls += 1;
    }
  });

  // Desktop checks + SEO + screenshots
  for (const route of ROUTES) {
    trackingDemo = route === "/demo";
    await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(250);

    const metrics = await page.evaluate(() => ({
      title: document.title,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || null,
      robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") || null,
      ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") || null,
      jsonLd: document.querySelectorAll('script[type="application/ld+json"]').length,
      overflowX: document.documentElement.scrollWidth - window.innerWidth
    }));
    report.seoChecks[route] = {
      title: metrics.title,
      robots: metrics.robots,
      canonicalOk: Boolean(metrics.canonical && metrics.canonical.startsWith("https://")),
      ogTitleOk: Boolean(metrics.ogTitle),
      jsonLd: metrics.jsonLd
    };
    if (metrics.overflowX > 1) {
      report.overflowFailures.push({ route, viewport: "1440x900", overflowX: metrics.overflowX });
    }

    if (axePath && ["/", "/developer", "/contact", "/pricing", "/register", "/privacy"].includes(route)) {
      await page.addScriptTag({ path: axePath });
      const axe = await page.evaluate(() => window.axe.run(document));
      report.axeViolations[route] = axe.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.length
      }));
    }

    if (["/", "/developer", "/contact", "/pricing"].includes(route)) {
      const slug = route === "/" ? "home" : route.slice(1);
      const shot = path.join(outDir, `maturity-${slug}-desktop.png`);
      await page.screenshot({ path: shot, fullPage: route === "/developer" });
      report.screenshots.push(shot);
    }
  }

  // Dark mode screenshot on /developer
  await page.goto(`${baseUrl}/developer`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await page.waitForTimeout(150);
  const darkShot = path.join(outDir, "maturity-developer-dark.png");
  await page.screenshot({ path: darkShot });
  report.screenshots.push(darkShot);

  // Mobile 390px and 320px overflow sweep
  for (const vp of [
    { width: 390, height: 844 },
    { width: 320, height: 700 }
  ]) {
    await page.setViewportSize(vp);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
    for (const route of ["/", "/developer", "/contact", "/pricing", "/register", "/demo", "/login"]) {
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(180);
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflowX > 1) {
        report.overflowFailures.push({ route, viewport: `${vp.width}x${vp.height}`, overflowX });
      }
      if (vp.width === 390 && (route === "/" || route === "/developer")) {
        const slug = route === "/" ? "home" : route.slice(1);
        const mShot = path.join(outDir, `maturity-${slug}-mobile.png`);
        await page.screenshot({ path: mShot });
        report.screenshots.push(mShot);
      }
    }
  }

  console.log(JSON.stringify(report, null, 2));
} finally {
  if (browser) await browser.close();
  server.close();
}
