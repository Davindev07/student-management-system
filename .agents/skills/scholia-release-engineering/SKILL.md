---
name: scholia-release-engineering
description: Reusable release-readiness, zero-secret verification, fail-closed legacy cutover, and Lighthouse/a11y gating workflow for Scholia Academic OS.
---

# Scholia Release Engineering

## Mandatory Pre-Release Gates
1. **Zero Secret Access:** Never read, search, copy, or commit `.env` or credential files. Audit tracked diffs safely for secret patterns before every checkpoint commit.
2. **Recoverable Checkpoints:** Tag every verified milestone locally (`phase-N-checkpoint`) before risky upgrades or cutover edits.
3. **Runtime vs Dev Audit Split:** Confirm `npm audit --omit=dev` reports **0** critical/high runtime vulnerabilities before release; document any dev-only tooling advisories honestly with exact mitigation (never expose dev servers to public networks).
4. **Fail-Closed Legacy Cutover:** Never deploy a new frontend while an unauthenticated legacy API remains publicly reachable. Always set `enableLegacyRoutes: false` in serverless production handlers and never roll back to an unauthenticated backend.
5. **No-Cache Authenticated Responses:** Attach `Cache-Control: no-store` and `Pragma: no-cache` on `/api/v1/*` and configure `app.set("trust proxy", 1)` behind edge proxies for accurate rate-limiting IP resolution and secure cookie handling.
6. **Evidence Before Release Claims:** Record real outputs for typecheck, lint, unit/integration tests against loopback MongoDB, code-split build, Playwright + `axe-core`, responsive `320–1920 px` overflow checks, and Lighthouse numeric scores against the local production build.
