# sethvin.dev — Design Spec

**Date:** 2026-08-10
**Status:** Approved design, ready for implementation planning

---

## 1 · Problem

The site is `dillionverma/portfolio` with the content swapped. Structure is unmodified: one 225-line `src/app/page.tsx` rendering seven sections in a `max-w-2xl` column, all data in a frozen `DATA` object in `src/data/resume.tsx`.

Every visual decision is a shadcn default — neutral greys with zero hue, Inter at three sizes, `font-bold` on every heading, uniform `space-y-10`, and `BlurFade` applied identically to ~40 elements on a fixed 0.04s cascade. The template is recognisable on sight. Nothing in it communicates "Apple Core OS and multi-agent systems," which is the actual story.

---

## 2 · Audience and structure

**Primary:** recruiters and hiring managers, scanning for ~30 seconds.
**Secondary:** engineers who will read technical depth.

Resolved as **two doors**:

- **`/` — the résumé door.** Conventional, scan-optimised, fast. A recruiter is never blocked or asked to learn a control scheme.
- **`/world` — the game door.** A Stardew-style pixel overworld you explore to learn about the work.

`/` is the portfolio itself with a prominent but non-blocking invitation to `/world`. **Not** a splash screen forcing a choice — that adds friction for the primary audience to serve the secondary one.

The two doors share a palette, a type system and an art language, so they read as one project rather than a portfolio with a game bolted on.

---

## 3 · Design system

Everything derives from **Apollo 46** (lospec.com/palette-list/apollo). The palette was chosen for the game, and the website inherits from it — not the reverse.

### Colour tokens

Replacing the shadcn greys in `src/app/globals.css`:

| Token | Hex | Use |
|---|---|---|
| `--background` | `#10141f` | Page base |
| `--surface` | `#202e37` | Cards, panels |
| `--border` | `#394a50` | Hairlines, dividers |
| `--muted` | `#819796` | Dates, meta, secondary text |
| `--foreground` | `#ebede9` | Body text |
| `--accent` | `#c65197` | Links, focus rings, interactive |
| `--accent-dim` | `#a23e8c` | Small text on light backgrounds |
| `--positive` | `#75a743` | Availability indicator |

**Accent discipline.** `#c65197` marks things that *do something* — links, focus states, interactive affordances. It never decorates. This mirrors the game's rule, where magenta marks enterable doors, NPCs with unheard dialogue, and collectibles, and appears nowhere else. The rule is what makes it function as wayfinding rather than styling.

**Contrast.** `#c65197` on `#10141f` ≈ 5.5:1 — passes for body text and UI. On a light surface it drops to ≈3.6:1, which passes for large text and borders only; use `--accent-dim` (≈5:1) for anything small on light. Light mode is retained via `next-themes`, with the neutral ramp inverted (`#ebede9` base, `#202e37` text).

### Typography

| Role | Face | Rationale |
|---|---|---|
| Body, UI | Inter (existing local `InterVariable.woff2`) | Already loaded; a genuinely good reading face. No new weight. |
| Meta, labels, dates | System mono stack | Character with zero bytes. Ties visually to the game's mono UI. |
| Wordmark, game UI | Bitmap pixel face (default: Departure Mono) | Loaded **only** on `/world`. Never in body copy. Substitutable in Phase 2 without affecting the left door. |

The current type system has one weight decision (`font-bold`) and three sizes. Replacing it with a real scale — display / heading / body / meta, with weight and tracking varying deliberately — is most of what separates this from the template.

### Motion

`BlurFade` currently fires on every element at a uniform delay, which reads as a page-load effect rather than intent. Replace with motion that earns its place: section reveals on scroll into view, hover states on interactive elements, and page transitions between doors. Everything respects `prefers-reduced-motion`.

---

## 4 · Left door — `/`

Restructured, not just restyled.

1. **Hero** — name, one plain-language line on what he does, location, availability. Primary actions: résumé PDF, email, GitHub, LinkedIn. Plus a pixel-art preview card inviting entry to `/world`.
2. **Selected experience** — five roles as editorial rows (company, role, dates, 2–3 impact lines). Not uniform cards; hierarchy reflects relevance.
3. **Projects** — cards. Case study pages are on the roadmap; until they exist, cards link to the live project or source.
4. **Skills** — grouped by category. The current flat wall of 24 badges communicates less than six grouped clusters would.
5. **Contact.**

### Copy changes

Current description reads as keyword soup, and *"Senior Full-Stack Engineer"* above *"graduating May 2027"* is a credibility problem a recruiter will notice. Replace with plain speech about what he actually builds. Same facts, no inflation.

### Content corrections

| Issue | Location | Fix |
|---|---|---|
| Solfège dates reversed — "January 2025 - November 2024" | `resume.tsx` | Correct the range |
| Apple (May 2023 – Dec 2024) fully overlaps CourseBite (May 2023 – May 2024) | `resume.tsx` | Correct to actual dates; overlapping full-time roles read as an error |
| Email social URL is `#mailto:...` — the `#` breaks it | `resume.tsx` | `mailto:` |
| Contact email is `@yahoo.com` | `resume.tsx` | Confirm intended address |
| "visiualizer" typo | `resume.tsx` | "visualizer" |

### Deletions

Blog is cut. Remove `src/app/blog/`, `src/data/blog.ts`, `src/components/mdx.tsx`, `content/hello-world.mdx`, and the `Blog` entry in `DATA.navbar`. Drop the now-unused deps: `gray-matter`, `unified`, `remark-parse`, `remark-rehype`, `rehype-pretty-code`, `rehype-stringify`, `shiki`. Keep `react-markdown` only if still used for descriptions.

Navigation: with Blog gone the dock is Home plus socials plus theme toggle, so it needs rethinking rather than leaving a one-item nav.

### Repo hygiene

`.next/` is committed. Remove from tracking and add to `.gitignore`. `tsconfig.tsbuildinfo` and `.DS_Store` likewise.

---

## 5 · Right door — `/world`

### Art direction

| Decision | Value |
|---|---|
| Tile size | 32 × 32 |
| Perspective | ¾ (building fronts visible) |
| Palette | Apollo 46, extended within ramps only |
| Dialogue | Portrait boxes, Stardew-style |
| Character sprites | 32 × 64, 2 tiles tall |
| Art source | Hand-drawn by Sethvin |

Full breakdown in [`docs/asset-manifest.md`](../../asset-manifest.md) — ~265 pieces with dimensions and filenames.

### World scope

One 40 × 30 town plus three interiors (Series, Apple, Projects Lab). Five buildings: Series, Apple, CourseBite, UT Dallas, Projects Lab. Eight NPCs — five exterior, three interior. Eight artifacts, one per place.

Deferred to roadmap: the progression loop (collection, completion shelf) and additional regions. The engine and map format support both; they're additive.

### Mechanics — v1

Walk, talk, enter. No combat, no inventory, no time system.

- **Movement** — WASD/arrows, 4-directional, AABB collision against a Tiled collision layer
- **Depth sorting** — sprites sort by bottom edge, so the player walks behind wall tops and in front of wall bottoms. Required by ¾ perspective.
- **Interaction** — proximity prompt, `E` to talk or enter
- **Dialogue** — portrait box, multi-page, magenta marks NPCs with unheard lines
- **Transitions** — fade between exterior and interiors
- **Persistence** — `localStorage` records places visited and dialogue seen. No accounts.

### Mobile

Free-roam on a phone is genuinely poor, and recruiters open links on phones constantly. Mitigation: `/world` renders an on-screen d-pad below the tablet breakpoint, and the résumé door is always one tap away. The game is explicitly the secondary experience; it does not get optimised at the primary audience's expense.

---

## 6 · Technical architecture

Next.js 15 App Router and React 19 stay.

```
src/
  app/
    page.tsx          — left door (server component, static)
    world/page.tsx    — right door (client, dynamic import, ssr: false)
    globals.css       — Apollo tokens
  components/
    site/             — left-door components
    game/             — React↔Phaser bridge, dialogue overlay, d-pad
  game/
    scenes/           — Phaser scenes (Boot, Town, Interior)
    systems/          — dialogue, interaction, persistence
  data/
    resume.tsx        — single source of truth for BOTH doors
    dialogue.ts       — NPC scripts, typed against resume.tsx
public/
  game/art/           — spritesheets, tilesets
  game/maps/          — Tiled JSON exports
```

**Engine:** Phaser 3, dynamically imported on `/world` only (`next/dynamic`, `ssr: false`). ~300 KB gzipped that the résumé door never downloads. Phaser provides tilemap loading, sprite animation, camera follow, collision and input — so implementation time goes to dialogue, interiors and polish rather than engine plumbing.

**Map pipeline:** Aseprite → PNG → Tiled (32 × 32 orthogonal) → JSON → `public/game/maps/`. New maps require no code changes.

**Single source of truth.** `src/data/resume.tsx` feeds both doors. `dialogue.ts` references it rather than restating facts, so a job title can't say one thing on the résumé and another in the game. This is the main structural defence against the two doors drifting apart.

**React ↔ Phaser boundary.** Phaser owns the canvas; React owns the dialogue overlay, d-pad and HUD, communicating via a typed event emitter. Dialogue rendered in React means it's selectable, accessible and styleable with the same tokens as the left door.

---

## 7 · Phasing

Art is the long pole and belongs to Sethvin; engine work belongs to Claude. They run in parallel.

| Phase | Contents | Blocked on art? |
|---|---|---|
| **1 · Foundation** | Apollo design system, left door restructure, copy rewrite, content corrections, blog removal, repo hygiene | No — ships immediately |
| **2 · World v1** | Phaser scaffold, `/world` route, tilemap render, player movement, collision, camera | Player sheet + terrain tiles |
| **3 · Inhabited** | Buildings, NPCs, dialogue system, portraits, interaction | Buildings, NPC sheets, portraits |
| **4 · Interiors** | Three rooms, transitions, artifacts | Interior tilesets, furniture |
| **Roadmap** | Case studies, `/about`, progression loop, additional regions | — |

Phase 1 is independent and delivers a complete, credible portfolio on its own. If the game stalls, the site is still finished — this is the central risk mitigation.

---

## 8 · Risks

**Art volume is the dominant risk.** ~265 pieces at 32 × 32 with ¾ perspective and hand-drawn portraits is roughly 85 hours of drawing, alongside school and a founding-engineer role. The more ambitious option was taken at every fork — 32px over 16, ¾ over top-down, portraits, painterly shading — each reasonable alone, compounding together.

Mitigations, in order of preference:
1. Phase 1 ships regardless, so the site is never hostage to the world
2. Four cut lines documented in the manifest take ~265 pieces to ~150 without design changes
3. Interiors are additive — shipping with Series only is a supported state, not a regression

**Mobile experience** is acknowledged as weaker and deliberately not optimised at the primary audience's expense.

**Scope creep in interiors.** Every room invites furniture that wasn't planned. Furniture list is fixed in the manifest; additions are v2.

---

## 9 · Decisions made

| Decision | Choice |
|---|---|
| Scope | Restructure + redesign |
| Audience | Recruiters first, engineers second |
| Depth layer | Full — case studies and `/about` on roadmap |
| Blog | Cut |
| Game placement | Two doors |
| Game concept | Pixel overworld |
| Tile size | 32 × 32 |
| Palette | Apollo 46 |
| Accent | `#c65197` magenta, interactive only |
| Perspective | ¾ (Stardew) |
| Dialogue | Portrait boxes |
| Shading | Painterly, constrained within Apollo ramps |
| Progression loop | Deferred to v2 |
| World scope | One town + three interiors |
| Engine | Phaser 3, dynamically imported |
