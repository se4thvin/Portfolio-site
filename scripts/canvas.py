#!/usr/bin/env python3
"""
The canvas contract between artist and engine.

art/canvas-spec.json is the single source of truth for every artwork's name and
dimensions. This script does two things with it:

    --check   validate art/ against the spec: wrong size, unknown file,
              misplaced file, and what's still outstanding
    --docs    regenerate docs/canvas-guide.md from the spec

The name in the spec is BOTH what you type into Pixquare's Name field and the
exported filename stem, so there is never a translation step between the two.

Usage:
    python3 scripts/canvas.py --check
    python3 scripts/canvas.py --docs
    python3 scripts/canvas.py --todo        # what's left to draw
"""

import argparse
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPEC = os.path.join(ROOT, "art", "canvas-spec.json")
ART = os.path.join(ROOT, "art")
GUIDE = os.path.join(ROOT, "docs", "canvas-guide.md")


def load():
    with open(SPEC) as f:
        return json.load(f)


def index(spec):
    """name -> (group, item)"""
    out = {}
    for g in spec["groups"]:
        for it in g["items"]:
            out[it["name"]] = (g, it)
    return out


def check(spec):
    try:
        from PIL import Image
    except ImportError:
        sys.exit("Pillow required: pip3 install pillow")

    by_name = index(spec)
    seen, problems, ok = set(), [], 0

    for dirpath, _, files in os.walk(ART):
        for fn in sorted(files):
            if not fn.lower().endswith(".png"):
                continue
            stem = os.path.splitext(fn)[0]
            path = os.path.join(dirpath, fn)
            rel = os.path.relpath(path, ROOT)

            if stem not in by_name:
                problems.append(f"  UNKNOWN   {rel}\n"
                                f"            not in canvas-spec.json — typo in the "
                                f"artwork name, or a new asset that needs adding to the spec")
                continue

            g, it = by_name[stem]
            seen.add(stem)
            want_dir = os.path.join(ART, g["dir"])
            w, h = Image.open(path).size

            if (w, h) != (it["w"], it["h"]):
                problems.append(f"  SIZE      {rel}\n"
                                f"            is {w}x{h}, spec says {it['w']}x{it['h']}")
            elif os.path.dirname(path) != want_dir:
                problems.append(f"  LOCATION  {rel}\n"
                                f"            should live in art/{g['dir']}/")
            else:
                ok += 1

    total = len(by_name)
    required = sum(1 for n, (g, it) in by_name.items() if not it.get("optional"))

    print(f"spec: {total} canvases ({required} required, {total - required} optional)")
    print(f"found: {len(seen)}   passing: {ok}\n")

    if problems:
        print("\n".join(problems))
        print(f"\n{len(problems)} problem(s).")
        return 1

    if not seen:
        print("No artwork yet — nothing to validate. This passes until art lands.")
    else:
        print(f"all {ok} files match the spec.")
    return 0


def todo(spec):
    by_name = index(spec)
    have = set()
    for dirpath, _, files in os.walk(ART):
        for fn in files:
            if fn.lower().endswith(".png"):
                have.add(os.path.splitext(fn)[0])

    for g in spec["groups"]:
        missing = [it for it in g["items"] if it["name"] not in have]
        if not missing:
            continue
        req = [i for i in missing if not i.get("optional")]
        print(f"\n{g['title']}  ({len(missing)} left, {len(req)} required)")
        for it in missing:
            flag = "  (optional)" if it.get("optional") else ""
            print(f"    {it['name']:34s} {it['w']:>4} x {it['h']:<4}{flag}")
    return 0


def docs(spec):
    T = spec["tile"]
    L = []
    L.append("# Canvas Guide")
    L.append("")
    L.append("**Generated from `art/canvas-spec.json` — do not hand-edit.** "
             "Regenerate with `python3 scripts/canvas.py --docs`.")
    L.append("")
    L.append("Every canvas you will ever create, with the exact **Name**, **Width** and "
             "**Height** to type into Pixquare's *Create new artwork* dialog.")
    L.append("")
    L.append("---")
    L.append("")
    L.append("## The *Create new artwork* dialog")
    L.append("")
    L.append("Four fields are **identical for every canvas**. Set them once and stop thinking about them:")
    L.append("")
    L.append("| Dialog field | Value |")
    L.append("|---|---|")
    L.append("| **Colour mode** | `Indexed` |")
    L.append("| **Palette** | `apollo-day` — import `palette/apollo-day-import.png` once, then pick it from *Saved* |")
    L.append("| **Background** | Transparent (the checkerboard preview — this is the default) |")
    L.append("| **Timelapse** | Your call. Worth leaving on — a recording of the world being built is portfolio material in itself. |")
    L.append("")
    L.append("Only **Name**, **Width** and **Height** change between canvases. Those are the three columns in every table below.")
    L.append("")
    L.append("| Rule | |")
    L.append("|---|---|")
    L.append("| **Name** | Exactly as listed. It is also the export filename — nothing gets renamed. |")
    L.append("| **Width / Height** | Exactly as listed. Validated by `python3 scripts/canvas.py --check`. |")
    L.append(f"| **Tile size** | {T} × {T} — every world canvas is a multiple of it |")
    L.append("| **Save to** | `art/<group>/<name>.png` — the group folder is named in each section |")
    L.append("")
    L.append("Anything taller than one tile must have its **base row flush with the bottom "
             "edge** of the canvas. The engine sorts depth by the bottom edge, so a sprite "
             "with padding underneath will render in front of things it should be behind.")
    L.append("")
    L.append("Check your work at any time:")
    L.append("")
    L.append("```bash")
    L.append("python3 scripts/canvas.py --check   # sizes and names")
    L.append("python3 scripts/canvas.py --todo    # what's left")
    L.append("python3 scripts/check-palette.py    # off-palette pixels")
    L.append("```")
    L.append("")

    grand = 0
    for g in spec["groups"]:
        n = len(g["items"])
        grand += n
        L.append("---")
        L.append("")
        L.append(f"## {g['title']}")
        L.append("")
        L.append(f"`art/{g['dir']}/` — {n} canvas{'es' if n != 1 else ''}")
        L.append("")
        if g.get("note"):
            L.append(f"> {g['note']}")
            L.append("")
        L.append("| Name | Width | Height | Notes |")
        L.append("|---|---|---|---|")
        for it in g["items"]:
            note = it.get("note", "")
            if it.get("optional"):
                note = ("optional — " + note) if note else "optional"
            L.append(f"| `{it['name']}` | **{it['w']}** | **{it['h']}** | {note} |")
        L.append("")

    # slot maps
    L.append("---")
    L.append("")
    L.append("## Terrain slot map")
    L.append("")
    L.append("`terrain-main` is one 256 × 256 canvas divided into an 8 × 8 grid of "
             "32 × 32 slots. **Position is meaning** — Tiled and the engine address tiles "
             "by index, so a tile in the wrong cell is a tile in the wrong place. "
             "`-` means leave it empty; those slots are reserved for growth.")
    L.append("")
    hdr = "| row | " + " | ".join(f"col {i}" for i in range(8)) + " |"
    L.append(hdr)
    L.append("|---" * 9 + "|")
    for r, row in enumerate(spec["terrain_slots"]):
        cells = " | ".join(f"`{c}`" if c != "-" else "—" for c in row)
        L.append(f"| **{r}** | {cells} |")
    L.append("")
    L.append("Tile index = `row × 8 + col`, counting from 0.")
    L.append("")
    L.append("---")
    L.append("")
    L.append("## Interior slot map")
    L.append("")
    L.append("Each interior tileset is 128 × 128 — a 4 × 4 grid, 12 slots used.")
    L.append("")
    L.append("| row | col 0 | col 1 | col 2 | col 3 |")
    L.append("|---|---|---|---|---|")
    for r, row in enumerate(spec["interior_slots"]):
        cells = " | ".join(f"`{c}`" if c != "-" else "—" for c in row)
        L.append(f"| **{r}** | {cells} |")
    L.append("")
    L.append("---")
    L.append("")
    L.append("## Sprite sheet layout")
    L.append("")
    L.append("`player-sheet` and every `npc-*` sheet share one layout: **4 columns × 4 rows "
             "of 32 × 64 frames**, 128 × 256 total.")
    L.append("")
    L.append("| row | frames | contents |")
    L.append("|---|---|---|")
    L.append("| **0** | 0–3 | `walk-down` |")
    L.append("| **1** | 4–7 | `walk-left` |")
    L.append("| **2** | 8–11 | `walk-up` |")
    L.append("| **3** | 12–14 | `idle-down`, `idle-left`, `idle-up` (frame 15 spare) |")
    L.append("")
    L.append("**Draw left-facing only.** The engine mirrors it for right-facing movement, "
             "which saves you a quarter of every character sheet. Feet occupy the bottom "
             "32 × 32 of each frame; the head overhangs the tile behind.")
    L.append("")
    L.append(f"---")
    L.append("")
    L.append(f"**{grand} canvases total.**")
    L.append("")

    os.makedirs(os.path.dirname(GUIDE), exist_ok=True)
    with open(GUIDE, "w") as f:
        f.write("\n".join(L))
    print(f"wrote {os.path.relpath(GUIDE, ROOT)}  ({grand} canvases)")
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--docs", action="store_true")
    ap.add_argument("--todo", action="store_true")
    a = ap.parse_args()
    spec = load()
    if a.docs:
        return docs(spec)
    if a.todo:
        return todo(spec)
    return check(spec)


if __name__ == "__main__":
    sys.exit(main())
