---
name: scholia-product-maturity
description: >
  Reusable engineering and design standards for maturing a full-stack web application
  into a credible, privacy-conscious commercial SaaS product: unified brand identity,
  creator page craft, honest contact/pricing/trust pages, single-use invitation onboarding,
  action centers, user-scoped preferences, opt-in Web Audio, SEO hygiene, and ASVS/DPDP audits.
---

# Scholia Product Maturity Standards

Apply this skill whenever refining a multi-role web platform toward commercial SaaS readiness.

## 1. Brand & Copy Hygiene
- Remove internal phase labels, temporary naming notes, local CLI commands, and implementation jargon from user-facing UI, comments shown in UI, error strings, and `<title>` tags.
- Keep creator attribution in one dedicated `/developer` page plus a tasteful footer/homepage note.
- Centralize brand name, creator identity, verified social link, contact categories, pricing tiers, and FAQ copy in a single config module (`src/config/siteConfig.ts`).
- Label synthetic demo data clearly; never fabricate customer counts, testimonials, SLAs, prices, addresses, phone numbers, or certifications.

## 2. Invitation-Based Onboarding (Zero Public Admin Signup)
- Generate high-entropy 32-byte tokens; store **only** SHA-256 hashes in the database.
- Atomically consume single-use tokens (`findOneAndUpdate` guarding `acceptedAt`, `revokedAt`, and `expiresAt`).
- Derive `institutionId`, `email`, and `roles` strictly from the server-side invitation record.
- Never leak token hashes in listing endpoints or logs; show raw tokens once upon creation/regeneration.

## 3. Opt-In Web Audio Feedback
- Off by default, zero autoplay, low adjustable volume, immediate mute, single lazy `AudioContext`.
- Synthesize subtle original cues (confirm, copy, toggle, notice, error) with zero external downloads.
- Never trigger on hover, scroll, keystrokes, or sensitive auth/MFA steps; never rely on audio alone.

## 4. Trust, Privacy & Commercial Positioning
- Document essential cookies only; never add fake consent banners, trackers, or unverified compliance claims.
- Map security reviews to OWASP ASVS 5.0 L2 verification targets honestly (`PASS`, `FAIL`, `UNVERIFIED`, `NOT APPLICABLE`) — never claim formal certification.
- Cite primary-source statutory timelines (e.g., India DPDP Rules, 2025 notified Nov 13–14, 2025 with staggered commencement).
- Never paywall fundamental security, MFA, RBAC, privacy, or accessibility controls.

## 5. SEO & Safe Indexing
- Unique `<title>`, description, canonical, Open Graph metadata, sitemap, and `robots.txt` for public routes only.
- Exclude `/platform/*`, `/api/*`, `/login`, `/register`, `/reset-password`, and staging hosts from indexing.
- Never use `robots.txt` as an access-control boundary.
