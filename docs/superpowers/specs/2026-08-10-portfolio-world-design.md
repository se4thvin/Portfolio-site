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
| Solfège dates reversed — "January 2025 - November 2024" | `resume.tsx` | Range runs backwards. Assume "November 2024 – January 2025" pending confirmation. |
| Email social URL is `#mailto:...` — the `#` breaks it | `resume.tsx` | `mailto:` |
| Contact email | `resume.tsx` | Change `nanasethvin@yahoo.com` → `nanasethvin@gmail.com` (confirmed) |
| "visiualizer" typo | `resume.tsx` | "visualizer" |

**Concurrent roles — a design requirement, not a data fix.** Apple (May 2023 – Dec 2024) and CourseBite (May 2023 – May 2024) genuinely overlap; both are correct as recorded. But a reader scanning a vertical list of date ranges parses an overlap as an error and discounts the whole résumé.

The list layout must therefore make concurrency deliberate and readable:

- Roles are laid out on a shared time axis so overlap is *shown*, not inferred from two date strings the reader has to compare
- Commitment type is explicit on each role — Apple reads as `Internship`, CourseBite as `Founding engineer · concurrent`
- Overlapping entries are visually bracketed as a single period rather than stacked as two independent rows

This is the difference between "these dates look wrong" and "he was interning at Apple while founding a company," which is a considerably stronger claim than either role makes alone. The current uniform `ResumeCard` list cannot express it — which is one of the concrete reasons the experience section is being rebuilt rather than restyled.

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
| Editor | Pixquare, Indexed mode with the palette locked |
| Palette discipline | Enforced by the editor; `scripts/check-palette.py` is the CI backstop |
| Art source | Hand-drawn by Sethvin |

Full breakdown in [`docs/asset-manifest.md`](../../asset-manifest.md). Exact canvas dimensions and names in [`docs/canvas-guide.md`](../../canvas-guide.md), generated from `art/canvas-spec.json` and enforced by `scripts/canvas.py --check`, so the artist-facing guide and the validator cannot drift apart. 81 canvases.

### Lighting

Four lighting states, produced as index-parallel palette variants by `scripts/generate-palettes.py`:

| State | File | Character |
|---|---|---|
| Day | `palette/apollo-day.gpl` | Apollo unmodified — the authoring palette |
| Dusk | `palette/apollo-dusk.gpl` | Warm low sun; greens go olive, blues go slate, chroma slightly raised |
| Night | `palette/apollo-night.gpl` | Cool multiply, heavy desaturation; warm materials go fully neutral |
| Interior | `palette/apollo-interior.gpl` | Tungsten — warmer and flatter than day, but not darker |

Every variant preserves index order, so entry *N* is the same material step in all four. Lighting is therefore a substitution, never a repaint.

**Applied by exact colour substitution on exported PNGs**, not by re-mapping stored indices. `scripts/apply-lighting.py` maps each day-palette RGB to its counterpart in the target state, which the index-parallel palettes make well-defined. Working on exported RGB rather than on index data keeps the pipeline independent of which editor produced the file.

A colour outside the day palette has no defined value in the other three states — it passes through unchanged and renders wrong in whichever state wasn't being looked at. Two defences: Pixquare's Indexed mode with a locked palette makes producing one difficult in the first place, and `scripts/check-palette.py` gates the pipeline in CI, reporting off-palette colours with pixel counts, first coordinates and the nearest legal swatch, exiting non-zero.

**Grading is multiplicative, not hue-rotating.** An earlier generator rotated each colour toward a target hue and produced two failures worth recording: hue rotation takes the shortest arc around the wheel, so a ramp straddling the wheel sent different steps in opposite directions (dusk turned mid-blue purple while turning cyan green); and night pushed the brown ramp to `#834588`, a magenta — putting the reserved accent hue on every wooden surface after dark. Multiplying by a light colour is what real light does and cannot flip a hue.

**The accent is exempt by design.** The magenta ramp receives 15% of the lighting every other material gets, plus an exposure override at night. Magenta is the wayfinding system — it is the only signal distinguishing an enterable door from scenery. If it dimmed with the scene it would fail precisely when the world is hardest to read.

**Constraint this places on the art.** Night compresses the dark end of every ramp hard; the two darkest steps end up only a few values apart. Structural detail must therefore live in the *middle* of a ramp, with the extremes reserved for accents. Shading a silhouette using only the darkest two steps will read in daylight and vanish after dark.

**Implementation — build-time variants, not a runtime shader.** Exterior tilesets, props and character sprites are generated once per exterior state (day/dusk/night); interior tilesets and furniture against the interior palette only; UI is day-only. Phaser loads the variant for the current state. This needs no shader work and gives exact artistic control over every state.

A full-screen colour LUT filter would allow smooth interpolation between states rather than discrete swaps. It is the natural upgrade but is **not** specced for v1: Phaser 4 replaced pipelines with render nodes and FX with Filters, and the custom-filter API has not been verified. Discrete states with a short fade are sufficient.

**What drives the state:** the visitor's local clock, so arriving at 11pm shows the world at night, with a manual override in the HUD. Interior state is set by the map, not the clock.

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

**Engine:** **Phaser 4.2.1**, dynamically imported on `/world` only. Phaser 3.90.0 (May 2025) is the final Phaser 3 release and receives no further fixes; the official `phaserjs/template-nextjs` ships Phaser 4, and Phaser's own guidance is that there is no reason to start a new project on 3. None of the v4 breaking changes (render pipelines, FX/masks, `Mesh`/`Plane` removal) touch a Tilemap/Arcade/Scene/Input RPG.

**Bundle:** ~345 KB gzipped, measured — not the ~300 KB originally estimated. Phaser 4 is ~12% *larger* than Phaser 3. **Tree-shaking does not work**: the published `phaser.esm.js` is a webpack bundle re-exported as ESM, with no `sideEffects` field and no subpath exports. Claims to the contrary trace to a 2019 devlog describing an abandoned modular rewrite. The only real lever is the arcade-only build (~33 KB saving, UMD-only, needs a webpack alias) and it isn't worth taking. The `/world` route budget is therefore ~345 KB, and the résumé door still downloads none of it.

**Map pipeline:** Pixquare (Indexed) → PNG → `check-palette` → `apply-lighting` → **tile-extruder** → Tiled (32 × 32 orthogonal) → JSON → `public/game/v1/maps/`.

> The extrusion step is not optional. Without a 1 px extruded border, the GPU samples adjacent texels at tile edges and renders visible seams between tiles. Extruded tilesets load with `addTilesetImage(name, key, 32, 32, 1, 2)` — margin 1, spacing 2.

### Verified engine constraints

Each of these was confirmed against Phaser source, shipped types, or measurement. They are implementation requirements, not preferences.

| Constraint | Why |
|---|---|
| `'use client'` wrapper around the `next/dynamic` import | `ssr: false` is forbidden in Server Components. Phaser touches `window` at module-evaluation time and crashes SSR outright. |
| No official App Router template exists | The only Phaser Next template is Pages Router. The lifecycle component must be adapted, not copied. |
| Guard `Game` creation against double-invoke | `Game.destroy()` only sets `pendingDestroy` and tears down on the *next frame*. With `reactStrictMode: true` (already set in this repo), dev mount→unmount→remount briefly yields two canvases and runs `create()` twice. |
| `destroy(true)` — never `destroy(true, true)` | `noReturn: true` frees core plugins permanently; no further `Game` can be created on the page. |
| `EventBus.off(...)` on scene `SHUTDOWN` | The EventBus is a module singleton, not owned by the Game or Scene. Every `EventBus.on` inside a Scene leaks across restarts. The official template doesn't demonstrate this because its scenes only emit. |
| Camera zoom stays at exactly `1`; upscale via `Scale.FIT` | v4 gates all pixel rounding on `Number.isInteger(zoom)`. A fractional zoom silently disables rounding and reintroduces seams and shimmer. |
| Standard `TilemapLayer`, not `TilemapGPULayer` | Open issue #7317 — the GPU layer renders lines between tiles. |
| Assets referenced with leading-slash paths or `setPath('/game')` | **This repo sets `trailingSlash: true`.** The route is `/world/`, so the template's relative paths resolve to `/world/assets/…` and 404 with a blank canvas and no obvious error. |
| Version the asset path (`public/game/v1/…`) | Next serves `public/` with `Cache-Control: max-age=0` and no fingerprinting. Redrawn tiles would otherwise serve stale to returning visitors. |
| Animations created once in the Preloader | The AnimationManager is global to the Game; creating them per-scene warns on every map transition. |
| `setOrigin(0.5, 1)` on every y-sorted sprite | Makes depth sorting, collision authoring and Tiled placement agree on one anchor — the ground contact line. |
| `body.setSize(w, h)` **before** `setOffset(x, y)` | `setSize` defaults `center` to true and overwrites any offset already set. Player feet box: `setSize(20, 16).setOffset(6, 48)`. |

**Known risk:** open issue #7296 — a tilemap memory leak when a `Game` is destroyed and recreated on the same page, which is exactly what SPA navigation to and from `/world` does. Mitigation is to mount the game once and hide the container rather than unmounting. A portfolio visitor will not cycle the route enough for this to matter in practice, but it should not be discovered late.

**Depth sorting:** hybrid. Tilemap layers get fixed depths (ground 0, decor 1, overhead 10,000); only actors and tall props y-sort, via `setDepth(y)` each frame. Setting depth auto-queues a stable sort that runs once per frame, so ~50 sprites is negligible.

**Mobile d-pad:** built in React over the canvas, not `phaser4-rex-plugins`. Zero bundle cost, styled with the same Apollo tokens as the rest of the site, real `<button>` elements with labels, and `env(safe-area-inset-bottom)` handling for free. The one thing the plugin adds — analog 360° input — is the one thing a tile-walker doesn't want. Input crosses into Phaser through a plain mutable singleton read in `update()`, never React state, which would re-render at 60 fps.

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
| Engine | Phaser 4.2.1, dynamically imported (corrected from Phaser 3 after doc research) |
| Art editor | Pixquare — Indexed mode, palette locked, tilemap layer |
| Résumé pixel level | Pixel chrome only — hard edges and stepped shadows, all type in Inter |
