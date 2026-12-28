# Design System & Brand Proposal

> **Provisional Brand Name:** **Scholia** (temporary identity pending owner approval)
> **Alternative Proposals:** *Almanac* (calendar/operations emphasis), *Courtyard* (campus community emphasis).

## 1. Visual Direction

Warm, editorial, approachable, and unmistakably academic—eschewing generic purple/blue SaaS gradients, excessive glassmorphism, fake metrics, and repetitive card grids.

- **Public surfaces (`/`)** use asymmetrical editorial compositions, generous whitespace, a deep Forest Green narrative band, and restrained scroll-linked storytelling.
- **Operational surfaces (`/app`, `/students`, forms)** share the exact same color tokens and typography while prioritizing calm readability, scan speed, tabular numerals, and compact density.

## 2. Logo Concept

Original geometric inline SVG (`frontend/src/components/ui/BrandMark.tsx` & `frontend/public/favicon.svg`): an open folded academic ledger in Forest Green & Warm Ivory with a Sand spine and single Terracotta marker dot. Crisp down to 16 px.

## 3. Color Tokens (`frontend/src/styles/tokens.css`)

| Role | Light ("Warm Ivory") | Dark ("Evening Study") |
|---|---|---|
| Page background (`--bg`) | `#F7F2E8` | `#161410` |
| Surface (`--surface`) | `#FBF8F2` | `#1F1B16` |
| Soft parchment (`--surface-alt`) | `#EFE4D1` | `#29241D` |
| Sand (`--surface-sand`) | `#E5D3B3` | `#342D23` |
| Primary text (`--text`) | `#29241D` | `#F2ECE0` |
| Muted text (`--text-muted`) | `#5A5043` | `#C4B8A5` |
| Primary accent (`--accent` / Forest Green) | `#344A3D` | `#7DA38C` |
| Secondary accent (`--secondary` / Terracotta) | `#984E3C` | `#DF8E79` |
| Bronze anchor / text (`--bronze-accent` / `--bronze-text`) | `#B99B70` / `#755B35` | `#C8AD83` / `#D4B98D` |
| Inverted editorial band (`--surface-inverted`) | `#26352C` | `#101613` |
| Focus outline (`--focus`) | `#2B5B4A` | `#A5CBB4` |

Dedicated semantic pairs exist for `success`, `warning`, `danger`, and `info`. Theme override uses `<meta name="color-scheme">` + `localStorage` FOUC-prevention script + CSS `:root:has(...)` synchronization so native form controls and scrollbars adapt cleanly.

## 4. Typography

Loaded from Google Fonts (OFL-licensed) with `preconnect` and `display=swap`:

- **Display / Editorial Serif:** `Fraunces` (optical sizing, weights 400–700) — landing headlines, section titles, page `<h1>`, dialog headings.
- **UI & Body Sans-Serif:** `IBM Plex Sans` (weights 400–700) — navigation, paragraphs, forms, tables, operational copy.
- **Identifiers Only:** `IBM Plex Mono` (`tabular-nums`) — roll numbers, cohort codes, stage counters. Never used as decorative costume.

## 5. Motion & Reduced-Motion Rules

- Strong exponential ease-out (`cubic-bezier(0.23, 1, 0.32, 1)`), 140–220 ms for UI controls, compositor-only properties (`transform`, `opacity`).
- Native CSS Scroll-Driven Animations (`scroll(root block)`, `view()`) guarded by `@supports ((animation-timeline: scroll()) and (animation-range: 0% 100%))` and `@media (prefers-reduced-motion: no-preference)`.
- Motion (`motion/react`) wrapped in `<MotionConfig reducedMotion="user">` with `useReducedMotion()` guards on parallax and transitions.
- Zero scroll hijacking, zero scroll-lock intros, zero loading splash screens.

## 6. Reusable UI Primitives (`frontend/src/components/ui/`)

`BrandMark`, `Button`, `Field`/`Input`/`Textarea`/`Select`, `Card`/`StatusBadge`, `Dialog` (native `<dialog>` with `showModal()`), `Tabs` (Arrow-key navigable), `Skeleton`/`EmptyState`/`ErrorState`/`ErrorBoundary`, `ToastProvider` (`aria-live="polite"`), `ThemeToggle`.
