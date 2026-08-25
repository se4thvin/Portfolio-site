#!/usr/bin/env python3
"""
Enforce the accent reserve rule.

`#c65197` and its neighbours mark things that DO something — enterable doors,
NPCs with unheard dialogue, collectibles, the interact prompt. The moment the
accent appears on decoration, players stop scanning for it and the cheapest
wayfinding system in the game quietly stops working.

That rule is easy to write down and easy to break by accident: a magenta rug,
an NPC in a magenta shirt. This script makes it mechanical.

Usage: python3 scripts/check-accent.py
"""

import os
import re
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from palette_io import ROOT, hexstr, load_state

ART = os.path.join(ROOT, "art")
ALPHA_FLOOR = 8

# Only the saturated top of the magenta ramp is reserved. The dark end
# (magenta-0/1) is legitimate neutral shadow.
RESERVED_STEPS = {"magenta-3", "magenta-4", "magenta-5"}

# Files permitted to use it, with the reason each one qualifies as interactive.
ALLOWED = [
    (r"^buildings/bld-(series|apple|projects)-door\.png$", "enterable door"),
    (r"^artifacts/artifacts-sheet\.png$", "collectible"),
    (r"^ui/ui-prompt-interact\.png$", "interact prompt"),
    (r"^interiors/int-.*\.png$", "interior door handle"),
]


def allowed_for(rel):
    for pat, why in ALLOWED:
        if re.match(pat, rel):
            return why
    return None


def main():
    reserved = {rgb for rgb, label in load_state("day") if label in RESERVED_STEPS}
    print(f"reserved: {', '.join('#' + hexstr(c) for c in sorted(reserved))}\n")

    violations, ok = [], []
    for group in sorted(os.listdir(ART)):
        gdir = os.path.join(ART, group)
        if not os.path.isdir(gdir):
            continue
        for fn in sorted(os.listdir(gdir)):
            if not fn.endswith(".png"):
                continue
            rel = f"{group}/{fn}"
            im = Image.open(os.path.join(gdir, fn)).convert("RGBA")
            px = im.load()
            n = sum(
                1
                for y in range(im.height)
                for x in range(im.width)
                if px[x, y][3] >= ALPHA_FLOOR and px[x, y][:3] in reserved
            )
            if not n:
                continue
            why = allowed_for(rel)
            (ok if why else violations).append((rel, n, why))

    for rel, n, why in ok:
        print(f"  ok    {rel:44s} {n:>5} px  ({why})")
    if violations:
        print()
        for rel, n, _ in violations:
            print(f"  FAIL  {rel:44s} {n:>5} px  uses the reserved accent but is not interactive")
        print(f"\n{len(violations)} file(s) break the accent reserve rule.")
        print("Either recolour them, or add them to ALLOWED with a reason if they really are interactive.")
        return 1

    print(f"\naccent reserved correctly — {len(ok)} interactive file(s) use it, nothing else does.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
