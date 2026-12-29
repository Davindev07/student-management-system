---
name: scholia-analytics-and-dashboards
description: Architecture invariants for Scholia Academic OS role-specific dashboards, privacy-aware MongoDB aggregations, formula-safe CSV exports, and isolated public demos.
---

# Scholia Analytics, Reports & Public Demo Conventions

1. **Real Scoped Aggregations Only:** Never send raw institutional collections to the browser to compute metrics. Aggregate in MongoDB (`$match` `institutionId` first, then unwind/group).
2. **Honest Empty States:** Return `null` (displayed as `"No data"`) when a denominator is zero; display `0` only when the actual measured count is zero.
3. **Published-Only Comparisons:** Exclude `draft`, `submitted`, `returned`, and `approved` assessments from Student, Parent, and leadership performance aggregations and exports.
4. **CSV Formula-Injection Defense (CWE-1236):** Route every CSV cell through `neutralizeCsvCell()` (prefix leading `=`, `+`, `-`, `@`, `\t`, `\r` with `'`), emit `X-Content-Type-Options: nosniff`, and minimize PII.
5. **Multi-Child Cache Isolation:** Purge React Query caches keyed by previous child ID (`removeQueries`) immediately when a Parent switches linked children.
6. **Zero-Leak Public Demo:** Keep `/demo` strictly in browser-local React state with zero `/api/v1` network requests, zero auth cookies, prominent fictional-data notice, and a working Reset control.
