import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const distDir = path.join(repoRoot, "frontend", "dist");
const outDir = path.join(repoRoot, "output", "lighthouse");
fs.mkdirSync(outDir, { recursive: true });

const lhCli = path.join(
  process.env.USERPROFILE || "",
  ".gemini",
  "antigravity",
  "brain",
  "d6b47cc6-ec5c-421d-a03e-5c92c92ecda5",
  "scratch",
  "lh",
  "node_modules",
  "lighthouse",
  "cli",
  "index.js"
);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
  ".woff2": "font/woff2"
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  const safePath = path.normalize(url.pathname).replace(/^(\.\.(\/|\\|$))+/, "");
  let filePath = path.join(distDir, safePath === "/" ? "index.html" : safePath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, "index.html");
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
});

await new Promise((resolve) => server.listen(4195, "127.0.0.1", resolve));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const results = [];
try {
  for (const [label, route, preset] of [
    ["landing-desktop", "/", "desktop"],
    ["landing-mobile", "/", "mobile"],
    ["demo-desktop", "/demo", "desktop"]
  ]) {
    const outFile = path.join(outDir, `${label}.json`);
    const args = [
      lhCli,
      `http://127.0.0.1:4195${route}`,
      "--output=json",
      `--output-path=${outFile}`,
      "--only-categories=performance,accessibility,best-practices,seo",
      `--chrome-flags=--headless=new --no-sandbox`,
      "--quiet"
    ];
    if (preset === "desktop") args.push("--preset=desktop");

    const r = spawnSync(process.execPath, args, {
      encoding: "utf8",
      env: { ...process.env, CHROME_PATH: chromePath },
      timeout: 120000
    });
    if (fs.existsSync(outFile)) {
      const json = JSON.parse(fs.readFileSync(outFile, "utf8"));
      results.push({
        label,
        preset,
        performance: Math.round((json.categories.performance?.score ?? 0) * 100),
        accessibility: Math.round((json.categories.accessibility?.score ?? 0) * 100),
        bestPractices: Math.round((json.categories["best-practices"]?.score ?? 0) * 100),
        seo: Math.round((json.categories.seo?.score ?? 0) * 100),
        fcp: json.audits["first-contentful-paint"]?.displayValue,
        lcp: json.audits["largest-contentful-paint"]?.displayValue,
        cls: json.audits["cumulative-layout-shift"]?.displayValue,
        tbt: json.audits["total-blocking-time"]?.displayValue
      });
    } else {
      results.push({ label, error: (r.stderr || r.stdout || "No output").slice(0, 300) });
    }
  }
} finally {
  server.close();
}

console.log(JSON.stringify(results, null, 2));
