#!/usr/bin/env python3
"""
Generate dusk / night / interior variants of day-palette artwork.

Because Resprite saves full-colour PNGs rather than indexed files, lighting is
applied by exact colour substitution rather than by re-mapping palette indices.
The four palettes are index-parallel, so entry N in apollo-day.gpl maps to
entry N in every other state — that positional correspondence is what makes the
substitution well-defined.

Any pixel not present in the day palette is an error, not a warning: it has no
defined value in the other three states. Run check-palette.py first.

Usage:
    python3 scripts/apply-lighting.py art/ --out public/game/v1
    python3 scripts/apply-lighting.py art/interiors --states interior
"""

import argparse
import os
import sys

from PIL import Image

from palette_io import ROOT, hexstr, load_state

EXTERIOR_STATES = ["dusk", "night"]
ALL_STATES = ["dusk", "night", "interior"]
ALPHA_FLOOR = 8


def build_maps(states):
    """day rgb -> {state: rgb}. Relies on index-parallel palettes."""
    day = load_state("day")
    maps = {}
    for st in states:
        other = load_state(st)
        if len(other) != len(day):
            sys.exit(f"palette length mismatch: day={len(day)} {st}={len(other)}\n"
                     f"re-run scripts/generate-palettes.py")
        maps[st] = {d[0]: o[0] for d, o in zip(day, other)}
    return maps


def convert(src, mapping):
    img = Image.open(src).convert("RGBA")
    w, h = img.size
    px = img.load()
    out = Image.new("RGBA", (w, h))
    op = out.load()
    unknown = set()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < ALPHA_FLOOR:
                op[x, y] = (0, 0, 0, 0)
                continue
            key = (r, g, b)
            if key in mapping:
                nr, ng, nb = mapping[key]
                op[x, y] = (nr, ng, nb, a)
            else:
                unknown.add(key)
                op[x, y] = (r, g, b, a)
    return out, unknown


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("paths", nargs="+")
    ap.add_argument("--out", default="public/game/v1")
    ap.add_argument("--states", nargs="*", default=EXTERIOR_STATES,
                    choices=ALL_STATES)
    a = ap.parse_args()

    maps = build_maps(a.states)
    outroot = a.out if os.path.isabs(a.out) else os.path.join(ROOT, a.out)

    srcs = []
    for p in a.paths:
        full = p if os.path.isabs(p) else os.path.join(ROOT, p)
        if os.path.isfile(full):
            srcs.append(full)
        for dirpath, _, files in os.walk(full):
            srcs += [os.path.join(dirpath, f) for f in sorted(files)
                     if f.lower().endswith(".png")]

    if not srcs:
        print("no PNGs found — nothing to do")
        return 0

    all_unknown = set()
    written = 0
    for src in srcs:
        stem = os.path.splitext(os.path.basename(src))[0]
        for st in a.states:
            img, unknown = convert(src, maps[st])
            all_unknown |= unknown
            dest_dir = os.path.join(outroot, st)
            os.makedirs(dest_dir, exist_ok=True)
            dest = os.path.join(dest_dir, f"{stem}.png")
            img.save(dest, optimize=True)
            written += 1
        print(f"  {os.path.relpath(src, ROOT)} -> {', '.join(a.states)}")

    print(f"\nwrote {written} files under {os.path.relpath(outroot, ROOT)}/")

    if all_unknown:
        print(f"\nWARNING: {len(all_unknown)} off-palette colours were passed "
              f"through unchanged and will look wrong in every lighting state:")
        for rgb in sorted(all_unknown)[:12]:
            print(f"    #{hexstr(rgb)}")
        print("\nRun: python3 scripts/check-palette.py")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
