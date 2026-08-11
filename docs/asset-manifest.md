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

## Canvas sizes and names

**Every canvas, with the exact Name / Width / Height to type into Pixquare, lives in [`docs/canvas-guide.md`](canvas-guide.md).** That file is generated from `art/canvas-spec.json`, which is the single source of truth — so the guide and the validator can never disagree.

**81 canvases.** Fewer files than the ~265 "pieces" counted earlier, because tiles are grouped into tilesets and character frames into sheets. Same amount of drawing, far less file wrangling.

The artwork **Name** you type into Pixquare is also the exported filename. There is no translation step, and both are checked:

```bash
python3 scripts/canvas.py --check   # wrong size, unknown name, wrong folder
python3 scripts/canvas.py --todo    # what's left to draw
python3 scripts/check-palette.py    # off-palette pixels
```

Save exports to `art/<group>/<name>.png`. The group folders already exist.

### The four rules that will cost you a repaint if broken

1. **Base row flush with the bottom edge** on anything taller than one tile. The engine sorts depth by the bottom edge, so padding underneath makes a sprite render in front of things it should be behind.
2. **Position is meaning in tilesets.** `terrain-main` is an 8 × 8 grid where the engine addresses tiles by index — a tile in the wrong cell is a tile in the wrong place. Slot map is in the canvas guide.
3. **Left-facing only** for characters. The engine mirrors for right, which saves a quarter of every character sheet.
4. **No margin, no spacing** on tilesets. `tile-extruder` adds the border at build time; hand-drawn padding breaks it.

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
