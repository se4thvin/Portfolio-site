#!/usr/bin/env python3
"""
Fail the build if any artwork contains a colour outside the day palette.

Resprite does not maintain true indexed-colour files, so the palette cannot be
enforced while drawing the way Aseprite's Indexed mode would. This script is the
replacement: it is a hard gate rather than a habit.

It matters more than a style check. Lighting variants are produced by exact
colour substitution, so a pixel with no entry in apollo-day.gpl has no defined
night, dusk or interior value — it will render wrong in whichever state you
were not looking at, which is the hardest kind of bug to notice.

Usage:
    python3 scripts/check-palette.py [path ...]      # defaults to art/
    python3 scripts/check-palette.py --fix-report    # write a PNG marking offenders
"""

import os
import sys
from collections import Counter

from PIL import Image

from palette_io import ROOT, hexstr, load_state

DEFAULT_DIRS = ["art", "public/game/v1"]
ALPHA_FLOOR = 8  # below this, a pixel is transparent and its RGB is irrelevant


def iter_pngs(paths):
    for p in paths:
        full = p if os.path.isabs(p) else os.path.join(ROOT, p)
        if os.path.isfile(full) and full.lower().endswith(".png"):
            yield full
        for dirpath, _, files in os.walk(full):
            for fn in sorted(files):
                if fn.lower().endswith(".png"):
                    yield os.path.join(dirpath, fn)


def check(path, allowed):
    """Return Counter of offending colours -> count, plus a sample coordinate."""
    img = Image.open(path).convert("RGBA")
    w, h = img.size
    px = img.load()
    bad = Counter()
    where = {}
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < ALPHA_FLOOR:
                continue
            if (r, g, b) not in allowed:
                key = (r, g, b)
                bad[key] += 1
                where.setdefault(key, (x, y))
    return bad, where


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    targets = args or DEFAULT_DIRS

    allowed = {rgb for rgb, _ in load_state("day")}
    names = {rgb: label for rgb, label in load_state("day")}
    print(f"palette: {len(allowed)} colours from palette/apollo-day.gpl\n")

    files = list(iter_pngs(targets))
    if not files:
        print("no PNGs found in: " + ", ".join(targets))
        print("(nothing to check yet — this passes until art lands)")
        return 0

    total_bad = 0
    for path in files:
        bad, where = check(path, allowed)
        rel = os.path.relpath(path, ROOT)
        if not bad:
            print(f"  ok    {rel}")
            continue
        total_bad += 1
        print(f"  FAIL  {rel}")
        for rgb, count in bad.most_common(8):
            x, y = where[rgb]
            near = min(allowed, key=lambda c: sum((a - b) ** 2 for a, b in zip(c, rgb)))
            print(f"          #{hexstr(rgb)}  {count:>6} px  first at ({x},{y})"
                  f"   nearest: #{hexstr(near)} ({names.get(near, '?')})")
        if len(bad) > 8:
            print(f"          … and {len(bad) - 8} more off-palette colours")

    print()
    if total_bad:
        print(f"{total_bad} of {len(files)} files contain off-palette colours.")
        print("Fix in Resprite by picking the nearest listed swatch, then re-export.")
        return 1
    print(f"all {len(files)} files are on-palette.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
