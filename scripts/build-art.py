#!/usr/bin/env python3
"""
Full art build: validate -> lighting variants -> extrude tilesets -> public/.

    python3 scripts/build-art.py

Output layout consumed by the game:

    public/game/v1/day/<name>.png          sprites, props, portraits, ui
    public/game/v1/night/<name>.png        exterior only
    public/game/v1/dusk/<name>.png         exterior only
    public/game/v1/interior/<name>.png     interior tilesets + furniture
    public/game/v1/<state>/tiles/<name>.png  EXTRUDED tilesets (margin 1, spacing 2)

Extrusion is done here rather than via `npx tile-extruder` so the pipeline has
no network dependency and runs identically in CI.
"""

import os
import shutil
import subprocess
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from palette_io import ROOT, load_state

ART = os.path.join(ROOT, "art")
OUT = os.path.join(ROOT, "public", "game", "v1")
TILE = 32

# Which tilesets need extruding, and their grid size.
TILESETS = {
    "terrain-main": (8, 8),
    "int-series": (4, 4),
    "int-apple": (4, 4),
    "int-projects": (4, 4),
}

EXTERIOR_STATES = ["dusk", "night"]
ALPHA_FLOOR = 8


def sh(cmd):
    r = subprocess.run(cmd, shell=True, cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout + r.stderr)
        sys.exit(f"FAILED: {cmd}")
    return r.stdout


def extrude(src, dst, cols, rows, t=TILE):
    """1px border duplicated around each tile -> margin 1, spacing 2."""
    im = Image.open(src).convert("RGBA")
    w = cols * (t + 2)
    h = rows * (t + 2)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for r in range(rows):
        for c in range(cols):
            tile = im.crop((c * t, r * t, c * t + t, r * t + t))
            ox, oy = c * (t + 2) + 1, r * (t + 2) + 1
            out.paste(tile, (ox, oy))
            # edges
            out.paste(tile.crop((0, 0, 1, t)), (ox - 1, oy))
            out.paste(tile.crop((t - 1, 0, t, t)), (ox + t, oy))
            out.paste(tile.crop((0, 0, t, 1)), (ox, oy - 1))
            out.paste(tile.crop((0, t - 1, t, t)), (ox, oy + t))
            # corners
            for sx, sy, dx, dy in ((0, 0, -1, -1), (t - 1, 0, t, -1),
                                   (0, t - 1, -1, t), (t - 1, t - 1, t, t)):
                out.paste(tile.crop((sx, sy, sx + 1, sy + 1)), (ox + dx, oy + dy))
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    out.save(dst)


def recolor(src, dst, mapping):
    im = Image.open(src).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < ALPHA_FLOOR:
                continue
            m = mapping.get((r, g, b))
            if m:
                px[x, y] = (m[0], m[1], m[2], a)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im.save(dst)


def build_maps():
    day = load_state("day")
    out = {}
    for st in EXTERIOR_STATES + ["interior"]:
        other = load_state(st)
        out[st] = {d[0]: o[0] for d, o in zip(day, other)}
    return out


def main():
    print("1. validating canvases")
    sh("python3 scripts/canvas.py --check")
    print("2. validating palette")
    sh("python3 scripts/check-palette.py art/")
    print("3. validating accent reserve")
    sh("python3 scripts/check-accent.py")

    # Clear only the lighting-state dirs. rmtree(OUT) would also delete maps/,
    # which this script does not own — running build-art after generate-maps
    # silently wiped all four maps and every tilemap 404'd.
    for st in ["day"] + EXTERIOR_STATES + ["interior"]:
        d = os.path.join(OUT, st)
        if os.path.isdir(d):
            shutil.rmtree(d)

    maps = build_maps()
    states = ["day"] + EXTERIOR_STATES + ["interior"]
    counts = {s: 0 for s in states}

    for group in sorted(os.listdir(ART)):
        gdir = os.path.join(ART, group)
        if not os.path.isdir(gdir):
            continue
        for fn in sorted(os.listdir(gdir)):
            if not fn.endswith(".png"):
                continue
            stem = fn[:-4]
            src = os.path.join(gdir, fn)

            # which lighting states does this asset need?
            if group == "interiors" or group == "furniture":
                want = ["day", "interior"]
            elif group in ("ui", "portraits", "artifacts"):
                want = ["day"]
            else:
                want = ["day"] + EXTERIOR_STATES

            for st in want:
                if stem in TILESETS:
                    cols, rows = TILESETS[stem]
                    tmp = os.path.join(OUT, "_tmp.png")
                    if st == "day":
                        shutil.copy(src, tmp) if os.path.isdir(OUT) else None
                        os.makedirs(OUT, exist_ok=True)
                        shutil.copy(src, tmp)
                    else:
                        os.makedirs(OUT, exist_ok=True)
                        recolor(src, tmp, maps[st])
                    extrude(tmp, os.path.join(OUT, st, "tiles", fn), cols, rows)
                    os.remove(tmp)
                else:
                    dst = os.path.join(OUT, st, fn)
                    if st == "day":
                        os.makedirs(os.path.dirname(dst), exist_ok=True)
                        shutil.copy(src, dst)
                    else:
                        recolor(src, dst, maps[st])
                counts[st] += 1

    print("4. lighting variants + extrusion")
    for s in states:
        print(f"   {s:9s} {counts[s]:>3} files")
    ts = os.path.join(OUT, "day", "tiles", "terrain-main.png")
    print(f"\n   extruded terrain-main -> {Image.open(ts).size} (margin 1, spacing 2)")
    print(f"   wrote {sum(counts.values())} art files to public/game/v1/")

    # Maps last, and always — so the two halves can never drift out of sync.
    print("\n5. maps")
    print(sh("python3 scripts/generate-maps.py").rstrip())


if __name__ == "__main__":
    main()
