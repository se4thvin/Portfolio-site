# Canvas Guide

**Generated from `art/canvas-spec.json` — do not hand-edit.** Regenerate with `python3 scripts/canvas.py --docs`.

Every canvas you will ever create, with the exact **Name**, **Width** and **Height** to type into Pixquare's *Create new artwork* dialog.

---

## The *Create new artwork* dialog

Four fields are **identical for every canvas**. Set them once and stop thinking about them:

| Dialog field | Value |
|---|---|
| **Colour mode** | `Indexed` |
| **Palette** | `apollo-day` — import `palette/apollo-day-import.png` once, then pick it from *Saved* |
| **Background** | Transparent (the checkerboard preview — this is the default) |
| **Timelapse** | Your call. Worth leaving on — a recording of the world being built is portfolio material in itself. |

Only **Name**, **Width** and **Height** change between canvases. Those are the three columns in every table below.

| Rule | |
|---|---|
| **Name** | Exactly as listed. It is also the export filename — nothing gets renamed. |
| **Width / Height** | Exactly as listed. Validated by `python3 scripts/canvas.py --check`. |
| **Tile size** | 32 × 32 — every world canvas is a multiple of it |
| **Save to** | `art/<group>/<name>.png` — the group folder is named in each section |

Anything taller than one tile must have its **base row flush with the bottom edge** of the canvas. The engine sorts depth by the bottom edge, so a sprite with padding underneath will render in front of things it should be behind.

Check your work at any time:

```bash
python3 scripts/canvas.py --check   # sizes and names
python3 scripts/canvas.py --todo    # what's left
python3 scripts/check-palette.py    # off-palette pixels
```

---

## Player

`art/player/` — 1 canvas

> One sheet, 4 columns x 4 rows of 32x64 frames. Draw LEFT-facing only; the engine mirrors for right. Row 0 walk-down (frames 0-3), row 1 walk-left (4-7), row 2 walk-up (8-11), row 3 idle-down/idle-left/idle-up (12-14), frame 15 spare.

| Name | Width | Height | Notes |
|---|---|---|---|
| `player-sheet` | **128** | **256** | 15 frames used of 16 |

---

## NPCs

`art/npc/` — 8 canvases

> Identical layout to the player sheet. If you take the cut line and make an NPC idle-only, draw row 3 and leave rows 0-2 empty - the canvas size does not change and no re-spec is needed.

| Name | Width | Height | Notes |
|---|---|---|---|
| `npc-series-lead` | **128** | **256** |  |
| `npc-apple-mentor` | **128** | **256** |  |
| `npc-coursebite-cofounder` | **128** | **256** |  |
| `npc-utd-professor` | **128** | **256** |  |
| `npc-vintage-eng` | **128** | **256** |  |
| `npc-series-agent` | **128** | **256** | interior |
| `npc-apple-engineer` | **128** | **256** | interior |
| `npc-project-demo` | **128** | **256** | interior |

---

## Terrain tileset

`art/terrain/` — 1 canvas

> ONE canvas, 8x8 grid of 32x32 slots. Tiled wants a single tileset image, not 40 files. Slot order is fixed - see docs/canvas-guide.md. 40 slots used, 24 reserved for growth. No margin, no spacing; tile-extruder adds the border at build.

| Name | Width | Height | Notes |
|---|---|---|---|
| `terrain-main` | **256** | **256** | 64 slots, 40 used |

---

## Buildings

`art/buildings/` — 10 canvases

> One canvas each, drawn 3/4 so the front face is visible. Base row must sit flush with the bottom edge - the engine sorts depth by the bottom edge.

| Name | Width | Height | Notes |
|---|---|---|---|
| `bld-series` | **128** | **160** | blue + neutral, glassy |
| `bld-apple` | **128** | **160** | neutral stone + glass |
| `bld-coursebite` | **96** | **128** | warm brown / orange |
| `bld-utd` | **128** | **160** | brick red |
| `bld-projects` | **96** | **160** | neutral + blue - NOT magenta |
| `bld-series-door` | **32** | **48** | magenta accent frame - enterable |
| `bld-apple-door` | **32** | **48** | magenta accent frame - enterable |
| `bld-projects-door` | **32** | **48** | magenta accent frame - enterable |
| `bld-coursebite-door` | **32** | **48** | NO accent - not enterable in v1 |
| `bld-utd-door` | **32** | **48** | NO accent - not enterable in v1 |

---

## Props

`art/props/` — 15 canvases

> Placed as sprites, not tiles, so sizes need not be square. Anything taller than one tile must have its base row flush with the bottom edge.

| Name | Width | Height | Notes |
|---|---|---|---|
| `prop-tree-oak` | **64** | **96** |  |
| `prop-tree-pine` | **64** | **96** |  |
| `prop-bush` | **32** | **32** |  |
| `prop-rock-sm` | **32** | **32** |  |
| `prop-rock-lg` | **64** | **32** |  |
| `prop-bench` | **64** | **32** |  |
| `prop-lamp` | **32** | **64** |  |
| `prop-sign` | **32** | **32** |  |
| `prop-mailbox` | **32** | **32** |  |
| `prop-planter` | **32** | **32** |  |
| `prop-bike-rack` | **64** | **32** |  |
| `prop-bin` | **32** | **32** |  |
| `prop-bulletin` | **64** | **48** |  |
| `prop-fountain` | **96** | **96** | town centrepiece |
| `prop-hedge` | **32** | **32** |  |

---

## Portraits

`art/portraits/` — 9 canvases

> Shown in the dialogue box at 3x = 192px on screen. Hardest art in the project - budget more time each than a building. 64x64 rather than 72x72 so it stays a clean multiple of the tile size.

| Name | Width | Height | Notes |
|---|---|---|---|
| `portrait-sethvin` | **64** | **64** | seen most - worth drawing twice |
| `portrait-series-lead` | **64** | **64** |  |
| `portrait-apple-mentor` | **64** | **64** |  |
| `portrait-coursebite-cofounder` | **64** | **64** |  |
| `portrait-utd-professor` | **64** | **64** |  |
| `portrait-vintage-eng` | **64** | **64** |  |
| `portrait-series-agent` | **64** | **64** |  |
| `portrait-apple-engineer` | **64** | **64** |  |
| `portrait-project-demo` | **64** | **64** |  |

---

## Interior tilesets

`art/interiors/` — 3 canvases

> One 4x4 tileset per room, 12 slots used of 16. In 3/4 view wall-upper renders behind the player and wall-lower in front - keep the visual break exactly at the halfway line so the depth sort looks right.

| Name | Width | Height | Notes |
|---|---|---|---|
| `int-series` | **128** | **128** |  |
| `int-apple` | **128** | **128** |  |
| `int-projects` | **128** | **128** |  |

---

## Furniture and set dressing

`art/furniture/` — 26 canvases

> Shared across all three interiors. Every -wide / -l variant is optional; one of each shape is enough if time is short.

| Name | Width | Height | Notes |
|---|---|---|---|
| `furn-desk` | **64** | **32** |  |
| `furn-desk-l` | **64** | **32** | optional |
| `furn-chair` | **32** | **32** |  |
| `furn-chair-side` | **32** | **32** | optional |
| `furn-monitor` | **32** | **32** |  |
| `furn-monitor-dual` | **64** | **32** | optional |
| `furn-server-rack` | **32** | **64** |  |
| `furn-server-rack-wide` | **64** | **64** | optional |
| `furn-whiteboard` | **64** | **48** |  |
| `furn-whiteboard-full` | **96** | **48** | optional |
| `furn-bookshelf` | **32** | **64** |  |
| `furn-bookshelf-wide` | **64** | **64** | optional |
| `furn-couch` | **64** | **32** |  |
| `furn-coffee-table` | **32** | **32** |  |
| `furn-plant-sm` | **32** | **32** |  |
| `furn-plant-lg` | **32** | **64** |  |
| `furn-lamp-desk` | **32** | **32** |  |
| `furn-water-cooler` | **32** | **48** |  |
| `furn-filing` | **32** | **48** |  |
| `furn-printer` | **32** | **32** |  |
| `furn-poster-01` | **32** | **32** |  |
| `furn-poster-02` | **32** | **32** |  |
| `furn-poster-03` | **32** | **32** |  |
| `furn-window-blind` | **32** | **32** |  |
| `furn-clock` | **32** | **32** |  |
| `furn-terminal` | **32** | **48** |  |

---

## Artifacts

`art/artifacts/` — 1 canvas

> ONE sheet, 8 slots of 32x32 in a row. Order: daemon (Apple), agent-graph (Series), ios-app (CourseBite), sp500, solfege, spotify, diploma (UTD), portfolio. These become the v2 collection shelf.

| Name | Width | Height | Notes |
|---|---|---|---|
| `artifacts-sheet` | **256** | **32** | 8 slots |

---

## UI

`art/ui/` — 7 canvases

> Not world art - these are drawn once and scaled by the engine. 9-slice frames must have their corner size respected exactly or the stretch will smear.

| Name | Width | Height | Notes |
|---|---|---|---|
| `ui-dialogue-box` | **48** | **48** | 9-slice, 16px corners |
| `ui-name-plate` | **36** | **36** | 9-slice, 12px corners |
| `ui-arrow` | **32** | **16** | 2 frames of 16x16, blinking |
| `ui-prompt-interact` | **64** | **32** | 2 frames of 32x32, magenta |
| `ui-key-e` | **32** | **32** |  |
| `ui-key-arrows` | **32** | **32** |  |
| `ui-icons` | **48** | **16** | 3 icons of 16x16: map, close, sound |

---

## Terrain slot map

`terrain-main` is one 256 × 256 canvas divided into an 8 × 8 grid of 32 × 32 slots. **Position is meaning** — Tiled and the engine address tiles by index, so a tile in the wrong cell is a tile in the wrong place. `-` means leave it empty; those slots are reserved for growth.

| row | col 0 | col 1 | col 2 | col 3 | col 4 | col 5 | col 6 | col 7 |
|---|---|---|---|---|---|---|---|---|
| **0** | `grass-01` | `grass-02` | `grass-03` | `grass-04` | `grass-flower` | `grass-rock` | `grass-patch` | — |
| **1** | `path-01` | `path-02` | `path-03` | `path-solo` | `path-n` | `path-s` | `path-e` | `path-w` |
| **2** | `path-ne` | `path-nw` | `path-se` | `path-sw` | `path-inner-ne` | `path-inner-nw` | `path-inner-se` | `path-inner-sw` |
| **3** | `ledge-top` | `ledge-left` | `ledge-right` | `ledge-corner-l` | `ledge-corner-r` | `ledge-face` | — | — |
| **4** | `fence-h` | `fence-v` | `fence-corner-l` | `fence-corner-r` | `fence-post` | — | — | — |
| **5** | `water-01` | `water-02` | `water-edge-n` | `water-edge-s` | `water-edge-e` | `water-edge-w` | — | — |
| **6** | — | — | — | — | — | — | — | — |
| **7** | — | — | — | — | — | — | — | — |

Tile index = `row × 8 + col`, counting from 0.

---

## Interior slot map

Each interior tileset is 128 × 128 — a 4 × 4 grid, 12 slots used.

| row | col 0 | col 1 | col 2 | col 3 |
|---|---|---|---|---|
| **0** | `floor-01` | `floor-02` | `floor-03` | `rug` |
| **1** | `wall-lower` | `wall-upper` | `wall-top` | `trim` |
| **2** | `wall-corner-l` | `wall-corner-r` | `door-in` | `window-in` |
| **3** | — | — | — | — |

---

## Sprite sheet layout

`player-sheet` and every `npc-*` sheet share one layout: **4 columns × 4 rows of 32 × 64 frames**, 128 × 256 total.

| row | frames | contents |
|---|---|---|
| **0** | 0–3 | `walk-down` |
| **1** | 4–7 | `walk-left` |
| **2** | 8–11 | `walk-up` |
| **3** | 12–14 | `idle-down`, `idle-left`, `idle-up` (frame 15 spare) |

**Draw left-facing only.** The engine mirrors it for right-facing movement, which saves you a quarter of every character sheet. Feet occupy the bottom 32 × 32 of each frame; the head overhangs the tile behind.

---

**81 canvases total.**
