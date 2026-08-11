# Asset Manifest — sethvin.dev world

Everything you need to draw, with exact dimensions and filenames. ~265 pieces total.

Check items off as you go. Nothing here depends on engine work — you can start today and I'll wire assets in as they land.

---

## Global rules

These apply to every file. Getting one wrong means a repaint, so they're worth reading once.

| Rule | Value |
|---|---|
| Tile size | **32 × 32** |
| Perspective | **¾ view** — you see building fronts, not roofs |
| Palette | **Apollo 46** — load the **day** palette and draw against it only |
| Shading | Extend *within* an Apollo ramp for soft transitions. Never invent a hue outside it. |
| Accent | `#c65197` — **interactive objects only** |
| Background | Transparent. Never composite onto grass. |
| Scale | Save at **1×**. A 32×32 tile is a 32×32 file. The engine upscales 3–4× at render. |
| Editor | **Pixquare** (recommended) or Resprite |
| Colour mode | **Indexed**, palette locked — Pixquare only |
| Format | Export PNG; `oxipng`/`pngquant` picks the final encoding at build |
| Naming | `kebab-case.png`, prefixed by category as listed below |

### Which app — Pixquare, and why it matters

Both work, but **Pixquare is the better fit for this project** on three counts, all of which are about this specific pipeline rather than general quality:

| | Pixquare | Resprite |
|---|---|---|
| **Indexed colour mode** | ✅ | ❌ full-colour only |
| **Palette lock** | ✅ can't delete locked colours | — |
| **Tileset / tilemap system** | ✅ | — |
| Palette import | `.px`, `.ase`, **image** | `.gpl`, `.rpl` |

**Indexed mode is the deciding factor.** In indexed mode the palette *dictates* the artwork — pixels store palette indices, so an off-palette colour is not something you can accidentally produce. Combined with palette lock, the rule stops depending on your discipline at 1am on tile 180.

That matters more here than on a normal art project. Lighting variants are produced by **exact colour substitution** — every day-palette colour maps to a defined dusk, night and interior value. A pixel outside the day palette has no defined value in the other three states, so it passes through unchanged and renders wrong in whichever lighting state you weren't looking at. That's a bug you find weeks later, on one tile, in one lighting condition.

The **tileset system** is a bonus that lands squarely on what you're drawing — you're producing a 32 × 32 tileset, and Pixquare has a tilemap layer built for exactly that.

**Set up:** new artwork ▸ colour mode **Indexed** ▸ import the palette ▸ leave it **locked**.

**Bonus you get for free in indexed mode:** swap the loaded palette to `apollo-night-import.png` and the artwork you're looking at instantly becomes its night version, because indexed pixels reference palette slots rather than colours. You can check how a tile reads after dark without leaving the app or running the build. Swap back to day before you keep drawing.

### The validator runs either way

```bash
python3 scripts/check-palette.py art/
```

It walks every PNG, reports any off-palette colour with a pixel count, first coordinate, and the nearest legal swatch to replace it with. Indexed mode should make it always pass — treat it as the seatbelt, not the brake. It runs in CI so a stray pixel can never reach the engine.

**If you stay on Resprite:** it has no indexed mode and saves full-colour pixels by design, so the validator becomes the *only* enforcement rather than a backstop. Turn on **Auto replace** (Menu ▸ Palette, iOS) — it updates matching pixels when you edit a swatch, which is the nearest equivalent — and run the validator often.

Other rules:

- **The palette lives in the repo** in `palette/` — one source of truth, emitted in four formats.  Start from Apollo 46 and let it grow to ~64–80 as you add intermediate steps *within* existing ramps for painterly shading. Growing it deliberately is fine; sampling arbitrarily is not. **Add new steps in `scripts/generate-palettes.py`, not to the `.gpl` by hand** — the file is generated, and the three lighting variants must stay index-parallel with it. Re-run the script and commit all four.
- **No partial alpha.** Fully opaque or fully transparent. Soft shadows, the magenta door glow and fades are runtime effects applied by Phaser via sprite alpha and tint. Draw hard edges; let the engine do the soft parts. (Pixels below alpha 8 are treated as transparent and ignored by both scripts.)

### Getting the palette in

Every state ships in four forms because the two apps read different things — **Pixquare does not import `.gpl`**, and Resprite does not import images.

```
palette/apollo-day-import.png   ← Pixquare:  46 × 1, one pixel per colour
palette/apollo-day.gpl          ← Resprite:  Menu ▸ Palette ▸ Import
palette/apollo-day.hex          ← fallback:  plain hex list
palette/apollo-day.png          ← reference: 16 px swatches to eyedrop from
```

**Pixquare:** palette panel ▸ `…` ▸ Import/Load ▸ Files ▸ `apollo-day-import.png`. One pixel per colour means no ambiguity about count or order — it will read exactly 46, in ramp order. (Pixquare truncates image palettes at 254 colours; we're well under.)

**Resprite:** Menu ▸ Palette ▸ Import ▸ `apollo-day.gpl`.

> **Gotcha, Resprite + Lospec only:** downloading a `.gpl` from Lospec on iOS makes Safari save it as `palette.gpl.html`, which Resprite won't recognise until renamed to end in `.gpl` (long-press in Files ▸ Rename). Doesn't affect the repo copies.

You only ever import the **day** palette. Dusk, night and interior are applied by the build.

Shipping format is a separate question and not yours to worry about: WebGL uploads every texture as RGBA regardless, so palette encoding only affects transfer size. Export plain PNG and let the build optimiser choose.

**Material ramps** — assign once, never deviate:

| Material | Ramp |
|---|---|
| Concrete, paths, metal, glass frames | `202e37 · 394a50 · 577277 · 819796 · a8b5b2 · c7cfcc` |
| Grass, hedges, canopy | `19332d · 25562e · 468232 · 75a743 · a8ca58 · d0da91` |
| Wood, doors, desks, dirt | `4d2b32 · 7a4841 · ad7757 · c09473 · d7b594 · e7d5b3` |
| Brick, roof tiles, terracotta | `241527 · 411d31 · 752438 · a53030 · cf573c · da863e` |
| Sky, water, glass, screens | `172038 · 253a5e · 3c5e8b · 4f8fba · 73bed3 · a4dddb` |
| Lamplight, sand, warm interiors | `341c27 · 602c2c · 884b2b · be772b · de9e41 · e8c170` |
| **Magenta — RESERVED** | `1e1d39 · 402751 · 7a367b · a23e8c · c65197 · df84a5` |

> **Correction to the mockup you saw:** I coloured the Projects building purple on the world-scope map. That violates the reserve rule. Projects should use the **blue** or **neutral** ramp — magenta stays exclusive to things you can interact with. Only the dark end of the magenta ramp (`1e1d39`, `402751`) is safe as generic shadow.

---

## Pipeline

1. **Pixquare** (Indexed mode, palette locked) — draw against the day palette. Export tilesets as a plain grid, **no margin, no spacing**. Don't hand-draw padding; a build step adds it. Save sources to `art/`.
2. **Validate** — `python3 scripts/check-palette.py art/` → must pass before anything downstream is meaningful
3. **Lighting** — `python3 scripts/apply-lighting.py art/ --out public/game/v1` → writes dusk/night/interior variants
4. **tile-extruder** — `npx tile-extruder --tileWidth 32 --tileHeight 32 --input art/town.png --output public/game/v1/tiles/town.png`
5. **Tiled** ([mapeditor.org](https://www.mapeditor.org), free) — import tilesets, paint maps, export JSON
6. Drop JSON in `public/game/v1/maps/`
7. Engine reads both — no code changes needed for new art

Steps 2–4 will be wrapped in a single `npm run art` once the engine work starts.

Set Tiled to a **32 × 32 grid, orthogonal** orientation.

> **Why the extrusion step exists.** Without a 1 px duplicated border around each tile, the GPU samples neighbouring texels at tile edges and you get thin seams between every tile — visible as a faint grid over the whole map. Extrusion is a build step, not something you draw. Keep your Resprite sources clean and un-padded; re-run the command whenever a tileset changes.

> **Why the path is versioned (`v1`).** Next.js serves `public/` with `Cache-Control: max-age=0` and no content hashing, so a returning visitor can get a stale tileset after you redraw one. Bumping to `v2/` when you do a significant art pass sidesteps it entirely.

### Two rules when authoring in Tiled

- **Doors, spawn points and NPC markers must be rectangles or points — never tile objects.** Tiled reports tile-object coordinates from the *bottom-left* while rectangles report *top-left*, and Phaser passes both through unchanged. Using rectangles avoids an entire class of "the door is 96 px too low" bugs.
- **Mark collision with a custom boolean property `collides` in the tileset editor**, not by tile index. Index-based collision breaks the moment you reorder or add a tile.

---

## 1 · Player — 15 frames

**`player-sheet.png`** — one sheet, each frame **32 × 64**

- [ ] `walk-down` × 4 frames
- [ ] `walk-up` × 4 frames
- [ ] `walk-side` × 4 frames
- [ ] `idle-down`, `idle-up`, `idle-side` × 1 each

**Draw left-facing only.** The engine mirrors it for right. Feet occupy the bottom 32×32; head overhangs the tile behind.

Draw this first — nothing else in the game moves until it exists.

---

## 2 · Exterior terrain — 40 tiles

All **32 × 32**. Prefix `terrain-`.

**Grass (7)**
- [ ] `terrain-grass-01` … `-04` — 4 variants, subtle. Randomised by the engine, so avoid anything eye-catching that will visibly repeat.
- [ ] `terrain-grass-flower`, `-rock`, `-patch`

**Path (3)**
- [ ] `terrain-path-01` … `-03`

**Grass → path transitions (13)**
- [ ] `terrain-path-n`, `-s`, `-e`, `-w`
- [ ] `terrain-path-ne`, `-nw`, `-se`, `-sw` (outer corners)
- [ ] `terrain-path-inner-ne`, `-inner-nw`, `-inner-se`, `-inner-sw`
- [ ] `terrain-path-solo`

**Ledges (6)** — the ¾ height break between grass levels
- [ ] `terrain-ledge-top`, `-left`, `-right`, `-corner-l`, `-corner-r`, `-face`

**Fence (5)**
- [ ] `terrain-fence-h`, `-v`, `-corner-l`, `-corner-r`, `-post`

**Water (6)** — only if you want a pond; skip freely
- [ ] `terrain-water-01`, `-02`
- [ ] `terrain-water-edge-n`, `-s`, `-e`, `-w`

---

## 3 · Buildings — 10 pieces

Each is **one PNG**, not a tileset. Drawn ¾ so the front face is visible.
Prefix `bld-`. Door overlays are separate files so the engine can animate the accent glow.

| Building | File | Size | Ramp |
|---|---|---|---|
| Series | `bld-series.png` | 128 × 160 | blue + neutral, glassy |
| Apple | `bld-apple.png` | 128 × 160 | neutral, stone + glass |
| CourseBite | `bld-coursebite.png` | 96 × 128 | warm brown / orange |
| UT Dallas | `bld-utd.png` | 128 × 160 | brick red |
| Projects Lab | `bld-projects.png` | 96 × 160 | neutral + blue |

- [ ] 5 building PNGs above
- [ ] `bld-series-door`, `bld-apple-door`, `bld-projects-door` — 32 × 48 each, magenta accent frame (these three are enterable)
- [ ] `bld-coursebite-door`, `bld-utd-door` — 32 × 48, **no accent** (not enterable in v1)

**Note on the enterable three:** put the accent only on the doorframe, not the whole façade.

---

## 4 · Props — 15 pieces

Prefix `prop-`.

- [ ] `prop-tree-oak` — 64 × 96
- [ ] `prop-tree-pine` — 64 × 96
- [ ] `prop-bush` — 32 × 32
- [ ] `prop-rock-sm` — 32 × 32
- [ ] `prop-rock-lg` — 64 × 32
- [ ] `prop-bench` — 64 × 32
- [ ] `prop-lamp` — 32 × 64
- [ ] `prop-sign` — 32 × 32
- [ ] `prop-mailbox` — 32 × 32
- [ ] `prop-planter` — 32 × 32
- [ ] `prop-bike-rack` — 64 × 32
- [ ] `prop-bin` — 32 × 32
- [ ] `prop-bulletin` — 64 × 48
- [ ] `prop-fountain` — 96 × 96 (town centrepiece)
- [ ] `prop-hedge` — 32 × 32

Anything taller than one tile needs its base row aligned to the tile grid — the engine sorts depth by the bottom edge.

---

## 5 · NPCs — 8 characters, 96 frames

Same rig as the player: **32 × 64** per frame, 12 frames each (3 directions × 4), left-facing only.
Prefix `npc-`.

**Exterior (5)**
- [ ] `npc-series-lead-sheet.png`
- [ ] `npc-apple-mentor-sheet.png`
- [ ] `npc-coursebite-cofounder-sheet.png`
- [ ] `npc-utd-professor-sheet.png`
- [ ] `npc-vintage-eng-sheet.png`

**Interior (3)**
- [ ] `npc-series-agent-sheet.png`
- [ ] `npc-apple-engineer-sheet.png`
- [ ] `npc-project-demo-sheet.png`

This is the single biggest block on the list — 96 frames. If you want to cut scope anywhere, cut NPCs to 4 directions of *idle only* (no walk cycle) for the static ones. Standing NPCs that never walk still read fine, and it takes this from 96 frames to 24.

---

## 6 · Portraits — 9 pieces

**72 × 72** each, shown in the dialogue box. Prefix `portrait-`.

- [ ] `portrait-sethvin` — the one seen most. Worth drawing twice.
- [ ] One per NPC above (8)

Highest-difficulty art in the project. Faces are unforgiving; budget more time per portrait than per building.

---

## 7 · Interiors — 62 pieces

Three rooms: **Series**, **Apple**, **Projects Lab**.

**Per-room tilesets — 12 tiles each, 36 total.** All 32 × 32, prefix `int-<room>-`.
- [ ] `floor-01`, `-02`, `-03`
- [ ] `wall-lower`, `wall-upper`, `wall-top`
- [ ] `wall-corner-l`, `wall-corner-r`
- [ ] `door-in`, `window-in`
- [ ] `rug`, `trim`

In ¾ view, `wall-upper` renders behind the player and `wall-lower` in front. Keep the visual break at exactly the halfway line so the sort looks right.

**Furniture & set dressing — 26 pieces.** Prefix `furn-`.
- [ ] `furn-desk` 64 × 32 · `furn-desk-l` 64 × 32 (corner variant)
- [ ] `furn-chair` 32 × 32 · `furn-chair-side` 32 × 32
- [ ] `furn-monitor` 32 × 32 · `furn-monitor-dual` 64 × 32
- [ ] `furn-server-rack` 32 × 64 · `furn-server-rack-wide` 64 × 64
- [ ] `furn-whiteboard` 64 × 48 · `furn-whiteboard-full` 96 × 48
- [ ] `furn-bookshelf` 32 × 64 · `furn-bookshelf-wide` 64 × 64
- [ ] `furn-couch` 64 × 32 · `furn-coffee-table` 32 × 32
- [ ] `furn-plant-sm` 32 × 32 · `furn-plant-lg` 32 × 64
- [ ] `furn-lamp-desk` 32 × 32 · `furn-water-cooler` 32 × 48
- [ ] `furn-filing` 32 × 48 · `furn-printer` 32 × 32
- [ ] `furn-poster-01` … `-03` 32 × 32
- [ ] `furn-window-blind` 32 × 32 · `furn-clock` 32 × 32
- [ ] `furn-terminal` 32 × 48

---

## 8 · Artifacts — 8 pieces

**32 × 32**, prefix `art-`. One per place, sitting in the world as a findable object. These become the v2 collection shelf, so draw them as isolated objects on transparent backgrounds.

- [ ] `art-daemon` — Apple
- [ ] `art-agent-graph` — Series
- [ ] `art-ios-app` — CourseBite
- [ ] `art-sp500` — S&P predictor
- [ ] `art-solfege` — gesture recognition
- [ ] `art-spotify` — data visualiser
- [ ] `art-diploma` — UT Dallas
- [ ] `art-portfolio` — this site

---

## 9 · UI — 10 pieces

Prefix `ui-`.

- [ ] `ui-dialogue-box` — 9-slice, **16 px corners**, 48 × 48 source. Scales to any width.
- [ ] `ui-name-plate` — 9-slice, 12 px corners, 36 × 36 source
- [ ] `ui-arrow` — 16 × 16, 2 frames (blinking "continue" indicator)
- [ ] `ui-prompt-interact` — 32 × 32, 2 frames, magenta
- [ ] `ui-key-e`, `ui-key-arrows` — 32 × 32 each
- [ ] `ui-icon-map`, `ui-icon-close`, `ui-icon-sound` — 16 × 16 each

---

## Suggested order

Draw in this order so there's always something playable:

1. **Player sheet** — 15 frames
2. **Grass + path + transitions** — 23 tiles → walkable world
3. **One building (Series) + door** → a place to walk to
4. **Your portrait + dialogue box** → conversations work
5. **Trees, fence, bench** → the town stops looking empty
6. Remaining buildings, then NPCs, then interiors, then artifacts

After step 4 the whole system is proven end to end and everything after is content.

---

## Cut lines, if time gets tight

In the order I'd cut:

1. **NPC walk cycles → idle only.** 96 frames becomes 24. Biggest saving on the list, smallest visible loss.
2. **Water tiles.** Six tiles, purely decorative.
3. **Interiors 3 → 1.** Ship with Series only; the engine supports the rest whenever you draw them.
4. **Furniture variants.** Every `-wide` / `-l` variant is optional — one of each shape is enough.

Cutting all four takes this from ~265 pieces to ~150 without changing the design.

---

## Lighting variants

Four palettes live in `palette/`, generated by `scripts/generate-palettes.py`:

| File | When |
|---|---|
| `apollo-day.gpl` | **Draw against this one.** The authoring palette. |
| `apollo-dusk.gpl` | Derived — warm low sun |
| `apollo-night.gpl` | Derived — moonlight |
| `apollo-interior.gpl` | Derived — tungsten, for indoor maps |

You only ever draw against `apollo-day.gpl`. The other three are generated by re-mapping indices, so every tile you draw gets night, dusk and interior for free.

**Two things this asks of you:**

- **Stay on-palette, without exception.** An off-palette pixel has no entry in the other three palettes and will render wrong in whichever lighting state you weren't looking at. This is the concrete reason for indexed authoring — it makes the mistake impossible rather than merely discouraged.
- **Keep structural detail in the middle of each ramp.** Night compresses the dark end hard; the two darkest steps of a ramp end up a few values apart. Shading a silhouette with only the darkest steps reads fine in daylight and disappears after dark. Use the extremes for accents, not for structure.

To regenerate after editing the palette:

```bash
python3 scripts/generate-palettes.py
```
