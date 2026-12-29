/**
 * Isolated Vercel Preview-to-Preview same-origin API proxy.
 *
 * Security invariants:
 * - Strictly scoped to the exact stable Frontend Preview host and exact stable Backend Preview origin.
 * - Zero fallback to the legacy production backend (`student-management-system-ashy-rho.vercel.app`).
 * - Reads `BACKEND_PROTECTION_BYPASS_SECRET` strictly server-side from Frontend Preview env vars;
 *   never exposed in `VITE_*`, browser bundles, query strings, logs, or responses.
 * - Preserves `Origin`, `Cookie`, `X-CSRF-Token`, and multi-value `Set-Cookie` headers so
 *   `HttpOnly; Secure; SameSite=Lax` sessions and double-submit CSRF work same-origin.
 * - Forces `Cache-Control: no-store` on all proxied responses.
 */

const ALLOWED_FRONTEND_HOST =
  "student-management-system-h-git-401f18-dap07tdec-5041s-projects.vercel.app";
const BACKEND_PREVIEW_ORIGIN =
  "https://student-management-system-git-u-160c9e-dap07tdec-5041s-projects.vercel.app";
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB cap

const FORWARDED_REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "content-type",
  "cookie",
  "origin",
  "referer",
  "user-agent",
  "x-csrf-token",
  "x-requested-with",
  "x-forwarded-for"
];

function getNormalizedHost(req) {
  const raw = req.headers["x-forwarded-host"] || req.headers.host || "";
  const first = Array.isArray(raw) ? raw[0] : String(raw).split(",")[0];
  return first.trim().toLowerCase().replace(/:\d+$/, "");
}

function buildTargetUrl(rawUrl) {
  const parsed = new URL(rawUrl || "/", "https://localhost");
  const rawPath = parsed.searchParams.get("__path") || "";
  const cleanPath = rawPath.replace(/^\/+/, "");

  if (
    !cleanPath ||
    cleanPath.includes("..") ||
    cleanPath.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(cleanPath) ||
    /^https?:/i.test(cleanPath)
  ) {
    return null;
  }

  const target = new URL(`/api/${cleanPath}`, BACKEND_PREVIEW_ORIGIN);
  if (
    target.origin !== BACKEND_PREVIEW_ORIGIN ||
    !target.pathname.startsWith("/api/")
  ) {
    return null;
  }

  for (const [key, value] of parsed.searchParams.entries()) {
    if (key !== "__path") {
      target.searchParams.append(key, value);
    }
  }
  return target;
}

async function readRequestBody(req) {
  if (req.method === "GET" || req.method === "HEAD") {
    return undefined;
  }
  if (req.readableEnded) {
    if (req.body === undefined || req.body === null) return undefined;
    if (Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === "string") return Buffer.from(req.body);
    return Buffer.from(JSON.stringify(req.body));
  }

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      const err = new Error("PAYLOAD_TOO_LARGE");
      err.code = "PAYLOAD_TOO_LARGE";
      throw err;
    }
    chunks.push(buf);
  }
  return total > 0 ? Buffer.concat(chunks) : undefined;
}

export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");

  if (getNormalizedHost(req) !== ALLOWED_FRONTEND_HOST) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "NOT_FOUND" }));
    return;
  }

  const targetUrl = buildTargetUrl(req.url);
  if (!targetUrl) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "INVALID_PATH" }));
    return;
  }

  let body;
  try {
    body = await readRequestBody(req);
  } catch (err) {
    if (err && err.code === "PAYLOAD_TOO_LARGE") {
      res.statusCode = 413;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "PAYLOAD_TOO_LARGE" }));
      return;
    }
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "INVALID_REQUEST_BODY" }));
    return;
  }

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const val = req.headers[name];
    if (val === undefined) continue;
    headers.set(name, Array.isArray(val) ? val.join(", ") : String(val));
  }

  const bypassSecret = (process.env.BACKEND_PROTECTION_BYPASS_SECRET || "").trim();
  if (bypassSecret) {
    headers.set("x-vercel-protection-bypass", bypassSecret);
  }

  let upstream;
  try {
    upstream = await fetch(targetUrl, {
      method: req.method || "GET",
      headers,
      body,
      redirect: "manual"
    });
  } catch {
    res.statusCode = 502;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: "STAGING_UPSTREAM_UNREACHABLE",
        message: "Unable to reach the isolated Backend Preview deployment."
      })
    );
    return;
  }

  const location = upstream.headers.get("location") || "";
  if (
    (upstream.status === 302 || upstream.status === 307 || upstream.status === 401) &&
    location.includes("vercel.com/sso-api")
  ) {
    res.statusCode = 502;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: "STAGING_PROTECTION_ACTIVE",
        message:
          "Backend Preview Deployment Protection blocked the server-side proxy. Configure BACKEND_PROTECTION_BYPASS_SECRET in Frontend Preview environment variables or allow this Frontend project under Backend Trusted Sources."
      })
    );
    return;
  }

  res.statusCode = upstream.status;

  const contentType = upstream.headers.get("content-type");
  if (contentType) {
    res.setHeader("Content-Type", contentType);
  }
  const contentDisposition = upstream.headers.get("content-disposition");
  if (contentDisposition) {
    res.setHeader("Content-Disposition", contentDisposition);
  }
  const retryAfter = upstream.headers.get("retry-after");
  if (retryAfter) {
    res.setHeader("Retry-After", retryAfter);
  }
  const setCookies =
    typeof upstream.headers.getSetCookie === "function"
      ? upstream.headers.getSetCookie()
      : [];
  if (setCookies.length > 0) {
    res.setHeader("Set-Cookie", setCookies);
  }

  if (req.method === "HEAD" || upstream.status === 204 || upstream.status === 304) {
    res.end();
    return;
  }

  const buffer = Buffer.from(await upstream.arrayBuffer());
  res.end(buffer);
}
