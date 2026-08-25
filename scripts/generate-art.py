#!/usr/bin/env python3
"""
Generate every canvas in art/canvas-spec.json as real, on-palette PNGs.

These are PLACEHOLDERS: programmatic, consistent, correctly sized, and strictly
within apollo-day. They exist so the whole pipeline and the game can be proven
end to end before a single tile is hand-drawn. Replace them one at a time — the
names, dimensions and slot positions are the contract, and nothing downstream
cares who drew the pixels.

Usage:  python3 scripts/generate-art.py [--only GROUP]
"""

import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from artlib import (ACCENT, ACCENT_HI, ACCENT_LO, BRICK, GLASS, GRASS, METAL,
                    OUT, P, PLASTER, SKIN, STONE, WATER, WOOD, Pix, h)
from palette_io import ROOT

T = 32
SPEC = json.load(open(os.path.join(ROOT, "art", "canvas-spec.json")))


# ══════════════════════════════════════════════════════════════ terrain

def grass(p, ox, oy, seed=0):
    p.noise(ox, oy, T, T, "green-2", "green-3", "green-1", seed, .10, .08)
    for i in range(6):
        bx = ox + int(h(i, seed, 7) * 28) + 2
        by = oy + int(h(seed, i, 11) * 27) + 2
        p.px(bx, by, "green-3")
        p.px(bx, by + 1, "green-3")


def path_fill(p, ox, oy, seed=0):
    p.noise(ox, oy, T, T, "grey-5", "grey-6", "grey-4", seed + 90, .13, .09)
    for j in range(0, T, 8):
        for i in range(0, T, 8):
            if h(ox + i, oy + j, seed) > .55:
                p.px(ox + i, oy + j + 3, "grey-4")


MASKS = {
    "full":      lambda i, j: True,
    "n":         lambda i, j: j >= 10,
    "s":         lambda i, j: j < 22,
    "w":         lambda i, j: i >= 10,
    "e":         lambda i, j: i < 22,
    "ne":        lambda i, j: j >= 10 and i < 22,
    "nw":        lambda i, j: j >= 10 and i >= 10,
    "se":        lambda i, j: j < 22 and i < 22,
    "sw":        lambda i, j: j < 22 and i >= 10,
    "inner-ne":  lambda i, j: not (i >= 22 and j < 10),
    "inner-nw":  lambda i, j: not (i < 10 and j < 10),
    "inner-se":  lambda i, j: not (i >= 22 and j >= 22),
    "inner-sw":  lambda i, j: not (i < 10 and j >= 22),
    "solo":      lambda i, j: (i - 16) ** 2 + (j - 16) ** 2 < 110,
}


def path_tile(p, ox, oy, key, seed=0):
    grass(p, ox, oy, seed)
    m = MASKS[key]
    tmp = Pix(T, T)
    path_fill(tmp, 0, 0, seed)
    for j in range(T):
        for i in range(T):
            if m(i, j):
                p.px(ox + i, oy + j, tmp.get(i, j))
    # darker lip where path meets grass
    for j in range(T):
        for i in range(T):
            if not m(i, j):
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if not m(i + dx, j + dy):
                    p.px(ox + i, oy + j, "grey-4")
                    break


def ledge(p, ox, oy, kind):
    if kind == "face":
        p.noise(ox, oy, T, T, "grey-4", "grey-5", "grey-3", 5, .12, .10)
        for j in range(0, T, 6):
            p.hline(ox, oy + j, T, "grey-3")
        return
    grass(p, ox, oy, 3)
    if kind == "top":
        p.rect(ox, oy + 22, T, 10, "grey-5")
        p.hline(ox, oy + 22, T, OUT)
        p.rect(ox, oy + 26, T, 6, "grey-4")
    elif kind in ("left", "right"):
        x0 = ox if kind == "left" else ox + 22
        p.rect(x0, oy, 10, T, "grey-5")
        p.vline(ox if kind == "left" else ox + T - 1, oy, T, "grey-4")
        p.vline(ox + 9 if kind == "left" else ox + 22, oy, T, OUT)
    else:  # corner-l / corner-r
        p.rect(ox, oy + 22, T, 10, "grey-5")
        p.hline(ox, oy + 22, T, OUT)
        x0 = ox if kind == "corner-l" else ox + 22
        p.rect(x0, oy, 10, T, "grey-5")
        p.vline(ox + 9 if kind == "corner-l" else ox + 22, oy, 23, OUT)


def fence(p, ox, oy, kind):
    grass(p, ox, oy, 4)
    if kind == "post":
        p.rect(ox + 13, oy + 8, 6, 20, "brown-1")
        p.rect(ox + 13, oy + 8, 6, 2, "brown-2")
        p.frame(ox + 13, oy + 8, 6, 20, OUT)
        return
    if kind in ("h", "corner-l", "corner-r"):
        p.rect(ox, oy + 12, T, 4, "brown-2")
        p.rect(ox, oy + 12, T, 1, "brown-3")
        p.rect(ox, oy + 20, T, 4, "brown-2")
        p.rect(ox, oy + 20, T, 1, "brown-3")
    if kind in ("v", "corner-l", "corner-r"):
        p.rect(ox + 14, oy, 4, T, "brown-2")
        p.rect(ox + 14, oy, 1, T, "brown-3")
    p.rect(ox + 13, oy + 8, 6, 20, "brown-1")
    p.frame(ox + 13, oy + 8, 6, 20, OUT)


def water(p, ox, oy, kind, seed=0):
    def fill(x, y, w, hgt):
        p.noise(x, y, w, hgt, "blue-2", "blue-3", "blue-1", seed + 40, .16, .12)
        for j in range(0, hgt, 5):
            for i in range(0, w, 9):
                if h(x + i, y + j, seed) > .5:
                    p.rect(x + i, y + j, 4, 1, "blue-4")
    if kind in ("01", "02"):
        fill(ox, oy, T, T)
        return
    grass(p, ox, oy, seed)
    if kind == "n":
        fill(ox, oy + 12, T, T - 12); p.hline(ox, oy + 12, T, "blue-1")
    elif kind == "s":
        fill(ox, oy, T, 20); p.hline(ox, oy + 19, T, "blue-1")
    elif kind == "e":
        fill(ox, oy, 20, T); p.vline(ox + 19, oy, T, "blue-1")
    else:
        fill(ox + 12, oy, T - 12, T); p.vline(ox + 12, oy, T, "blue-1")


def gen_terrain():
    p = Pix(256, 256)
    slots = SPEC["terrain_slots"]
    for r, row in enumerate(slots):
        for c, name in enumerate(row):
            ox, oy = c * T, r * T
            if name == "-":
                continue
            if name.startswith("grass"):
                grass(p, ox, oy, c)
                if name == "grass-flower":
                    p.px(ox + 15, oy + 14, "orange-5"); p.px(ox + 16, oy + 14, "orange-5")
                    p.px(ox + 15, oy + 15, "orange-4"); p.px(ox + 16, oy + 15, "orange-4")
                    p.px(ox + 14, oy + 15, "orange-5"); p.px(ox + 17, oy + 15, "orange-5")
                    p.vline(ox + 15, oy + 16, 4, "green-1")
                    p.px(ox + 24, oy + 22, "orange-5"); p.px(ox + 25, oy + 22, "orange-4")
                elif name == "grass-rock":
                    p.ellipse(ox + 16, oy + 20, 6, 4, "grey-5")
                    p.ellipse(ox + 15, oy + 19, 4, 2, "grey-6")
                    p.ellipse(ox + 16, oy + 22, 6, 2, "grey-4")
                elif name == "grass-patch":
                    # dirt, not clay — brown-2/3 read as pink against green
                    p.ellipse(ox + 16, oy + 17, 10, 7, "brown-1")
                    p.ellipse(ox + 15, oy + 16, 7, 4, "brown-2")
                    p.ellipse(ox + 16, oy + 19, 9, 4, "brown-0")
                    p.dither(ox + 7, oy + 11, 18, 12, "green-1", 3)
            elif name.startswith("path"):
                key = name.replace("path-", "")
                if name in ("path-01", "path-02", "path-03"):
                    path_fill(p, ox, oy, c)
                else:
                    path_tile(p, ox, oy, key, c)
            elif name.startswith("ledge"):
                ledge(p, ox, oy, name.replace("ledge-", ""))
            elif name.startswith("fence"):
                fence(p, ox, oy, name.replace("fence-", ""))
            elif name.startswith("water"):
                k = name.replace("water-edge-", "").replace("water-", "")
                water(p, ox, oy, k, c)
    p.save("terrain", "terrain-main")
    return 1


# ══════════════════════════════════════════════════════════════ characters

def char_frame(p, ox, oy, d, f, col):
    """32x64 frame. d in {down,left,up}; f 0..3 walk, 4 = idle."""
    skin, sksh, hair, shirt, shhi, pants, shoe = (
        col["skin"], col["skin_sh"], col["hair"], col["shirt"],
        col["shirt_hi"], col["pants"], col["shoe"])
    bob = 1 if f in (1, 3) else 0
    y = oy + bob

    # ---- legs / shoes (not bobbed) ----
    # Stride has to be exaggerated at this size or the cycle reads as a slide.
    # (lx, len, shoe_dx) per leg.
    legs = {
        0: ((12, 13, 0), (17, 13, 0)),        # contact
        1: ((10, 15, -2), (19, 9, 2)),        # left forward, right back
        2: ((12, 13, 0), (17, 13, 0)),        # contact
        3: ((13, 9, 2), (16, 15, -2)),        # right forward, left back
        4: ((12, 13, 0), (17, 13, 0)),        # idle
    }[f]
    for (lx, ll, sdx) in legs:
        p.rect(ox + lx, oy + 44, 4, ll, pants)
        p.vline(ox + lx, oy + 44, ll, OUT)
        p.vline(ox + lx + 3, oy + 44, ll, OUT)
        p.rect(ox + lx - 1 + sdx, oy + 44 + ll, 6, 4, shoe)
        p.frame(ox + lx - 1 + sdx, oy + 44 + ll, 6, 4, OUT)
    p.rect(ox + 10, oy + 61, 12, 1, "grey-1")

    # ---- torso ----
    p.rect(ox + 9, y + 25, 14, 21, shirt)
    p.rect(ox + 9, y + 25, 14, 3, shhi)
    p.vline(ox + 9, y + 25, 21, OUT)
    p.vline(ox + 22, y + 25, 21, OUT)
    p.hline(ox + 9, y + 25, 14, OUT)

    # ---- arms ----
    swing = {0: (0, 0), 1: (2, -2), 2: (0, 0), 3: (-2, 2), 4: (0, 0)}[f]
    for side, sx, sw in ((-1, 5, swing[0]), (1, 23, swing[1])):
        p.rect(ox + sx, y + 27 + sw, 4, 15, shirt)
        p.vline(ox + sx if side < 0 else ox + sx + 3, y + 27 + sw, 15, OUT)
        p.rect(ox + sx, y + 41 + sw, 4, 4, skin)
        p.frame(ox + sx, y + 41 + sw, 4, 4, OUT)

    # ---- neck ----
    p.rect(ox + 14, y + 22, 5, 4, sksh)

    # ---- head ----
    if d == "left":
        hx, hw = 10, 12
    else:
        hx, hw = 9, 14
    p.rect(ox + hx, y + 5, hw, 18, skin)
    p.rect(ox + hx + hw - 4, y + 8, 4, 15, sksh)
    p.vline(ox + hx, y + 5, 18, OUT)
    p.vline(ox + hx + hw - 1, y + 5, 18, OUT)
    p.hline(ox + hx, y + 22, hw, OUT)

    # ---- hair ----
    if d == "up":
        p.rect(ox + hx - 1, y + 2, hw + 2, 18, hair)
        p.rect(ox + hx - 1, y + 2, hw + 2, 1, OUT)
        p.vline(ox + hx - 2, y + 2, 18, OUT)
        p.vline(ox + hx + hw, y + 2, 18, OUT)
    else:
        p.rect(ox + hx - 1, y + 2, hw + 2, 7, hair)
        p.rect(ox + hx - 1, y + 2, 3, 13, hair)
        p.rect(ox + hx + hw - 2, y + 2, 3, 10, hair)
        p.hline(ox + hx - 1, y + 1, hw + 2, OUT)
        p.vline(ox + hx - 2, y + 2, 13, OUT)
        p.vline(ox + hx + hw + 1, y + 2, 10, OUT)

    # ---- face ----
    if d == "down":
        p.rect(ox + 12, y + 12, 2, 3, OUT)
        p.rect(ox + 18, y + 12, 2, 3, OUT)
        p.rect(ox + 14, y + 18, 4, 1, sksh)
    elif d == "left":
        p.rect(ox + 12, y + 12, 2, 3, OUT)
        p.px(ox + 9, y + 14, skin)
        p.px(ox + 9, y + 15, sksh)
        p.rect(ox + 12, y + 18, 3, 1, sksh)


CHARS = {
    "player-sheet":              dict(skin="brown-3", skin_sh="brown-2", hair="brown-0",
                                      shirt="blue-2", shirt_hi="blue-3", pants="grey-3", shoe="brown-0"),
    # Deliberately NOT magenta: clothing must never wear the reserved accent,
    # or players stop trusting it to mean "this does something".
    "npc-series-lead":           dict(skin="brown-4", skin_sh="brown-3", hair="grey-2",
                                      shirt="blue-0", shirt_hi="blue-1", pants="grey-2", shoe="grey-1"),
    "npc-apple-mentor":          dict(skin="brown-2", skin_sh="brown-1", hair="grey-1",
                                      shirt="grey-6", shirt_hi="grey-7", pants="grey-3", shoe="grey-1"),
    "npc-coursebite-cofounder":  dict(skin="brown-3", skin_sh="brown-2", hair="orange-2",
                                      shirt="orange-3", shirt_hi="orange-4", pants="brown-1", shoe="brown-0"),
    "npc-utd-professor":         dict(skin="brown-4", skin_sh="brown-3", hair="grey-8",
                                      shirt="red-2", shirt_hi="red-3", pants="grey-2", shoe="brown-0"),
    "npc-vintage-eng":           dict(skin="brown-2", skin_sh="brown-1", hair="brown-0",
                                      shirt="green-2", shirt_hi="green-3", pants="blue-1", shoe="grey-1"),
    "npc-series-agent":          dict(skin="brown-3", skin_sh="brown-2", hair="blue-1",
                                      shirt="blue-1", shirt_hi="blue-2", pants="grey-2", shoe="grey-1"),
    "npc-apple-engineer":        dict(skin="brown-4", skin_sh="brown-3", hair="brown-1",
                                      shirt="grey-4", shirt_hi="grey-5", pants="grey-2", shoe="grey-1"),
    "npc-project-demo":          dict(skin="brown-2", skin_sh="brown-1", hair="red-1",
                                      shirt="green-1", shirt_hi="green-2", pants="brown-0", shoe="brown-0"),
}


def gen_chars():
    n = 0
    for name, col in CHARS.items():
        p = Pix(128, 256)
        for row, d in enumerate(("down", "left", "up")):
            for f in range(4):
                char_frame(p, f * 32, row * 64, d, f, col)
        for i, d in enumerate(("down", "left", "up")):
            char_frame(p, i * 32, 3 * 64, d, 4, col)
        grp = "player" if name.startswith("player") else "npc"
        p.save(grp, name)
        n += 1
    return n


# ══════════════════════════════════════════════════════════════ buildings

BLD = {
    "bld-series":     dict(roof=["blue-1", "blue-2", "blue-3"], wall=["grey-6", "grey-7", "grey-5"], glassy=True),
    "bld-apple":      dict(roof=["grey-3", "grey-5", "grey-6"], wall=["grey-7", "grey-8", "grey-6"], glassy=True),
    "bld-coursebite": dict(roof=["orange-2", "orange-3", "orange-4"], wall=["brown-3", "brown-4", "brown-2"], glassy=False),
    "bld-utd":        dict(roof=["red-2", "red-3", "red-4"], wall=["brown-3", "brown-4", "brown-2"], glassy=False),
    "bld-projects":   dict(roof=["blue-1", "blue-2", "blue-3"], wall=["grey-5", "grey-6", "grey-4"], glassy=True),
}


def gen_buildings():
    n = 0
    for name, cfg in BLD.items():
        it = next(i for g in SPEC["groups"] for i in g["items"] if i["name"] == name)
        w, hgt = it["w"], it["h"]
        p = Pix(w, hgt)
        rlo, rmid, rhi = cfg["roof"]
        wlo, whi, wsh = cfg["wall"]
        rh = int(hgt * 0.38)

        # roof: trapezoid with shingle courses
        for r in range(rh):
            ins = int((rh - 1 - r) * (w * 0.17 / rh))
            c = rhi if r < max(2, rh * 0.14) else (rmid if r < rh * 0.72 else rlo)
            p.hline(ins, r, w - ins * 2, c)
            if r % 5 == 0 and r > 2:
                p.hline(ins, r, w - ins * 2, rlo)
            p.px(ins, r, OUT)
            p.px(w - ins - 1, r, OUT)
        p.rect(0, rh, w, 3, rlo)
        p.hline(0, rh, w, OUT)
        p.hline(0, rh + 2, w, OUT)

        wy = rh + 3
        p.rect(0, wy, w, hgt - wy, whi)
        p.noise(1, wy + 1, w - 2, hgt - wy - 2, whi, wlo, wsh, 12, .09, .07)
        for b in range(wy, hgt, 8):
            p.hline(1, b, w - 2, wsh)
        p.vline(0, wy, hgt - wy, OUT)
        p.vline(w - 1, wy, hgt - wy, OUT)
        p.hline(0, hgt - 1, w, OUT)
        p.rect(1, hgt - 7, w - 2, 6, wsh)

        # windows
        ww = max(10, int(w * 0.17))
        wh2 = int(ww * 1.1)
        for wx in (int(w * 0.13), w - int(w * 0.13) - ww):
            p.rect(wx, wy + 8, ww, wh2, OUT)
            g = "blue-3" if cfg["glassy"] else "blue-2"
            p.rect(wx + 1, wy + 9, ww - 2, wh2 - 2, g)
            p.rect(wx + 1, wy + 9, ww - 2, max(2, wh2 // 3), "blue-4")
            p.vline(wx + ww // 2, wy + 9, wh2 - 2, OUT)

        # doorway recess — the door sprite overlays this
        dw, dh = 20, 30
        dx = (w - dw) // 2
        p.rect(dx, hgt - dh, dw, dh, "grey-1")
        p.frame(dx, hgt - dh, dw, dh, OUT)

        # sign band
        sy = wy + 4
        p.rect(int(w * 0.28), sy, int(w * 0.44), 7, rlo)
        p.frame(int(w * 0.28), sy, int(w * 0.44), 7, OUT)
        p.rect(int(w * 0.31), sy + 2, int(w * 0.38), 3, whi)

        p.save("buildings", name)
        n += 1

    for name in ("bld-series-door", "bld-apple-door", "bld-projects-door",
                 "bld-coursebite-door", "bld-utd-door"):
        enterable = name in ("bld-series-door", "bld-apple-door", "bld-projects-door")
        p = Pix(32, 48)
        p.rect(4, 4, 24, 44, "brown-1")
        p.noise(6, 6, 20, 42, "brown-1", "brown-2", "brown-0", 3, .10, .10)
        p.frame(4, 4, 24, 44, OUT)
        p.vline(15, 6, 42, "brown-0")
        p.rect(8, 10, 6, 12, "brown-0")
        p.rect(18, 10, 6, 12, "brown-0")
        p.rect(20, 27, 3, 4, "orange-4" if not enterable else ACCENT_HI)
        if enterable:
            p.rect(2, 2, 28, 2, ACCENT)
            p.rect(2, 2, 2, 46, ACCENT)
            p.rect(28, 2, 2, 46, ACCENT)
            p.rect(4, 2, 24, 1, ACCENT_HI)
        else:
            p.rect(3, 3, 26, 1, "brown-2")
        p.save("buildings", name)
        n += 1
    return n


# ══════════════════════════════════════════════════════════════ props

def gen_props():
    made = 0
    items = {i["name"]: i for g in SPEC["groups"] if g["id"] == "props" for i in g["items"]}

    def new(name):
        it = items[name]
        return Pix(it["w"], it["h"])

    # trees
    for name, leaf in (("prop-tree-oak", "green-2"), ("prop-tree-pine", "green-1")):
        p = new(name)
        w, hgt = p.w, p.h
        cx, cy = w // 2, int(hgt * 0.36)
        rx, ry = w // 2 - 2, int(hgt * 0.32)
        if "pine" in name:
            for tier in range(3):
                tw = rx - tier * 5
                ty = cy - 18 + tier * 14
                for j in range(16):
                    ww = int(tw * (j / 16.0))
                    p.hline(cx - ww, ty + j, ww * 2, leaf if j % 4 else "green-0")
        else:
            p.ellipse(cx, cy, rx, ry, leaf)
            p.ellipse(cx - 4, cy - 5, rx - 5, ry - 6, "green-3")
            p.ellipse(cx + 5, cy + 6, rx - 7, ry - 8, "green-0")
        p.rect(cx - 4, cy + ry - 4, 8, hgt - (cy + ry - 4), "brown-1")
        p.rect(cx + 1, cy + ry - 4, 3, hgt - (cy + ry - 4), "brown-0")
        p.outline_alpha()
        p.save("props", name); made += 1

    p = new("prop-bush")
    p.ellipse(16, 20, 13, 10, "green-1")
    p.ellipse(13, 16, 9, 6, "green-2")
    p.ellipse(20, 22, 8, 5, "green-0")
    p.outline_alpha(); p.save("props", "prop-bush"); made += 1

    p = new("prop-hedge")
    p.rect(0, 8, 32, 22, "green-1")
    p.rect(0, 8, 32, 4, "green-2")
    p.dither(0, 12, 32, 16, "green-0", 3)
    p.hline(0, 29, 32, OUT); p.hline(0, 7, 32, OUT)
    p.save("props", "prop-hedge"); made += 1

    for name, rx, ry in (("prop-rock-sm", 9, 6), ("prop-rock-lg", 20, 9)):
        p = new(name)
        p.ellipse(p.w // 2, p.h - ry - 2, rx, ry, "grey-5")
        p.ellipse(p.w // 2 - 2, p.h - ry - 4, rx - 3, ry - 3, "grey-6")
        p.ellipse(p.w // 2, p.h - 4, rx, 3, "grey-4")
        p.outline_alpha(); p.save("props", name); made += 1

    p = new("prop-bench")
    p.rect(2, 10, 60, 6, "brown-2"); p.rect(2, 10, 60, 2, "brown-3")
    p.rect(2, 3, 60, 5, "brown-1")
    p.rect(6, 16, 5, 14, "grey-3"); p.rect(53, 16, 5, 14, "grey-3")
    p.outline_alpha(); p.save("props", "prop-bench"); made += 1

    p = new("prop-lamp")
    p.rect(13, 18, 6, 42, "grey-3"); p.vline(13, 18, 42, "grey-4")
    p.rect(9, 4, 14, 14, "grey-2")
    p.rect(11, 6, 10, 10, "orange-5"); p.rect(12, 7, 8, 5, "orange-4")
    p.rect(8, 58, 16, 4, "grey-4")
    p.outline_alpha(); p.save("props", "prop-lamp"); made += 1

    p = new("prop-sign")
    p.rect(14, 16, 4, 15, "brown-0")
    p.rect(3, 3, 26, 15, "brown-2"); p.rect(3, 3, 26, 3, "brown-3")
    p.rect(6, 8, 18, 2, "brown-0"); p.rect(6, 12, 12, 2, "brown-0")
    p.outline_alpha(); p.save("props", "prop-sign"); made += 1

    p = new("prop-mailbox")
    p.rect(14, 14, 4, 17, "brown-0")
    p.rect(6, 5, 20, 11, "grey-5"); p.rect(6, 5, 20, 3, "grey-6")
    p.rect(23, 4, 3, 6, "red-3")
    p.outline_alpha(); p.save("props", "prop-mailbox"); made += 1

    p = new("prop-planter")
    p.rect(7, 18, 18, 13, "red-3"); p.rect(7, 18, 18, 3, "red-4")
    p.ellipse(16, 13, 8, 7, "green-2"); p.ellipse(14, 11, 5, 4, "green-3")
    p.outline_alpha(); p.save("props", "prop-planter"); made += 1

    p = new("prop-bike-rack")
    p.rect(2, 24, 60, 4, "grey-4")
    for i in range(4):
        p.rect(8 + i * 14, 8, 4, 18, "grey-5")
        p.rect(8 + i * 14, 8, 4, 2, "grey-6")
    p.outline_alpha(); p.save("props", "prop-bike-rack"); made += 1

    p = new("prop-bin")
    p.rect(8, 9, 16, 21, "grey-4"); p.rect(8, 9, 16, 3, "grey-6")
    p.vline(12, 13, 15, "grey-5"); p.vline(19, 13, 15, "grey-5")
    p.outline_alpha(); p.save("props", "prop-bin"); made += 1

    p = new("prop-bulletin")
    p.rect(2, 2, 60, 32, "brown-1")
    p.rect(5, 5, 54, 26, "brown-3")
    p.rect(9, 9, 16, 11, "grey-8"); p.rect(29, 11, 18, 13, "orange-5")
    p.rect(11, 22, 22, 7, "blue-3")
    p.rect(8, 34, 5, 14, "brown-0"); p.rect(51, 34, 5, 14, "brown-0")
    p.outline_alpha(); p.save("props", "prop-bulletin"); made += 1

    p = new("prop-fountain")
    p.ellipse(48, 78, 40, 14, "grey-5")
    p.ellipse(48, 76, 40, 13, "grey-6")
    p.ellipse(48, 76, 32, 9, "blue-2")
    p.ellipse(48, 74, 30, 7, "blue-3")
    p.rect(44, 40, 8, 34, "grey-6")
    p.ellipse(48, 40, 13, 5, "grey-7")
    p.ellipse(48, 40, 9, 3, "blue-3")
    p.outline_alpha(); p.save("props", "prop-fountain"); made += 1
    return made


# ══════════════════════════════════════════════════════════════ portraits

PORTRAITS = [
    ("portrait-sethvin", "brown-3", "brown-2", "brown-0", "blue-2", "blue-3"),
    ("portrait-series-lead", "brown-4", "brown-3", "grey-2", "blue-0", "blue-1"),
    ("portrait-apple-mentor", "brown-2", "brown-1", "grey-1", "grey-6", "grey-7"),
    ("portrait-coursebite-cofounder", "brown-3", "brown-2", "orange-2", "orange-3", "orange-4"),
    ("portrait-utd-professor", "brown-4", "brown-3", "grey-8", "red-2", "red-3"),
    ("portrait-vintage-eng", "brown-2", "brown-1", "brown-0", "green-2", "green-3"),
    ("portrait-series-agent", "brown-3", "brown-2", "blue-1", "blue-1", "blue-2"),
    ("portrait-apple-engineer", "brown-4", "brown-3", "brown-1", "grey-4", "grey-5"),
    ("portrait-project-demo", "brown-2", "brown-1", "red-1", "green-1", "green-2"),
]


def gen_portraits():
    for name, skin, sksh, hair, shirt, shhi in PORTRAITS:
        p = Pix(64, 64)
        p.rect(0, 0, 64, 64, "blue-1")
        p.rect(0, 30, 64, 34, "blue-0")
        p.ellipse(32, 62, 30, 20, shirt)
        p.ellipse(32, 60, 26, 15, shhi)
        p.rect(27, 36, 10, 10, sksh)
        p.rect(18, 8, 28, 32, skin)
        p.rect(38, 12, 8, 28, sksh)
        p.rect(16, 4, 32, 12, hair)
        p.rect(16, 4, 8, 24, hair)
        p.rect(40, 4, 8, 18, hair)
        p.rect(24, 21, 4, 5, OUT); p.rect(36, 21, 4, 5, OUT)
        p.px(25, 22, "grey-9"); p.px(37, 22, "grey-9")
        p.rect(22, 17, 7, 2, hair); p.rect(35, 17, 7, 2, hair)
        p.rect(29, 30, 6, 2, sksh)
        p.rect(28, 33, 8, 2, "red-3")
        p.frame(14, 2, 36, 44, OUT)
        p.frame(0, 0, 64, 64, "grey-2")
        p.save("portraits", name)
    return len(PORTRAITS)


# ══════════════════════════════════════════════════════════════ interiors

# Rugs must NOT use the magenta ramp. It is reserved for interactive objects,
# and a decorative rug wearing it teaches players that magenta means nothing.
INT = {
    "int-series":   dict(floor=["grey-4", "grey-5", "grey-3"], wall=["blue-1", "blue-2"], rug="blue-2"),
    "int-apple":    dict(floor=["grey-6", "grey-7", "grey-5"], wall=["grey-7", "grey-8"], rug="grey-3"),
    "int-projects": dict(floor=["brown-2", "brown-3", "brown-1"], wall=["brown-4", "brown-5"], rug="green-2"),
}


def gen_interiors():
    slots = SPEC["interior_slots"]
    for name, cfg in INT.items():
        p = Pix(128, 128)
        fl, flh, fld = cfg["floor"]
        wl, wlh = cfg["wall"]
        for r, row in enumerate(slots):
            for c, s in enumerate(row):
                ox, oy = c * T, r * T
                if s == "-":
                    continue
                if s.startswith("floor"):
                    p.noise(ox, oy, T, T, fl, flh, fld, c + 2, .10, .08)
                    for k in range(0, T, 8):
                        p.hline(ox, oy + k, T, fld)
                elif s == "rug":
                    p.rect(ox, oy, T, T, fl)
                    p.rect(ox + 2, oy + 2, 28, 28, cfg["rug"])
                    p.frame(ox + 2, oy + 2, 28, 28, OUT)
                    p.rect(ox + 7, oy + 7, 18, 18, fl)
                elif s == "wall-lower":
                    p.rect(ox, oy, T, T, wlh)
                    p.rect(ox, oy + 24, T, 8, wl)
                    p.hline(ox, oy + 24, T, OUT)
                elif s == "wall-upper":
                    p.rect(ox, oy, T, T, wl)
                    p.rect(ox, oy, T, 4, wlh)
                elif s == "wall-top":
                    p.rect(ox, oy, T, T, "grey-2")
                    p.rect(ox, oy + 26, T, 6, "grey-1")
                elif s == "trim":
                    p.rect(ox, oy, T, T, wlh)
                    p.rect(ox, oy + 12, T, 6, "brown-1")
                    p.hline(ox, oy + 12, T, OUT); p.hline(ox, oy + 17, T, OUT)
                elif s.startswith("wall-corner"):
                    p.rect(ox, oy, T, T, wl)
                    x0 = ox if s.endswith("-l") else ox + 26
                    p.rect(x0, oy, 6, T, wlh)
                elif s == "door-in":
                    p.rect(ox, oy, T, T, wl)
                    p.rect(ox + 7, oy + 3, 18, 29, "brown-1")
                    p.frame(ox + 7, oy + 3, 18, 29, OUT)
                    p.vline(ox + 16, oy + 5, 26, "brown-0")
                    p.rect(ox + 20, oy + 17, 3, 3, ACCENT)
                elif s == "window-in":
                    p.rect(ox, oy, T, T, wl)
                    p.rect(ox + 5, oy + 7, 22, 17, OUT)
                    p.rect(ox + 6, oy + 8, 20, 15, "blue-3")
                    p.rect(ox + 6, oy + 8, 20, 5, "blue-4")
                    p.vline(ox + 15, oy + 8, 15, OUT)
        p.save("interiors", name)
    return len(INT)


# ══════════════════════════════════════════════════════════════ furniture

def gen_furniture():
    items = {i["name"]: i for g in SPEC["groups"] if g["id"] == "furniture" for i in g["items"]}
    made = 0
    for name, it in items.items():
        w, hgt = it["w"], it["h"]
        p = Pix(w, hgt)
        n = name

        if "desk" in n:
            p.rect(0, 4, w, 11, "brown-2"); p.rect(0, 4, w, 3, "brown-3")
            p.rect(2, 15, 5, hgt - 16, "brown-0"); p.rect(w - 7, 15, 5, hgt - 16, "brown-0")
        elif "chair" in n:
            p.rect(7, 13, 18, 7, "brown-2"); p.rect(7, 13, 18, 2, "brown-3")
            p.rect(7, 3, 18, 10, "brown-1")
            p.rect(9, 20, 3, 10, "brown-0"); p.rect(20, 20, 3, 10, "brown-0")
        elif "monitor" in n:
            cols = 2 if w > 32 else 1
            for k in range(cols):
                ox = k * 32
                p.rect(ox + 3, 3, 26, 19, "grey-2")
                p.rect(ox + 5, 5, 22, 15, "blue-2")
                p.rect(ox + 5, 5, 22, 5, "blue-3")
                p.rect(ox + 7, 8, 10, 2, "blue-4")
                p.rect(ox + 13, 22, 6, 6, "grey-3")
                p.rect(ox + 9, 28, 14, 3, "grey-4")
        elif "server-rack" in n:
            cols = 2 if w > 32 else 1
            for k in range(cols):
                ox = k * 32
                p.rect(ox + 3, 2, 26, hgt - 4, "grey-2")
                u = 0
                while 5 + u * 7 < hgt - 6:
                    p.rect(ox + 5, 5 + u * 7, 22, 5, "grey-3")
                    p.px(ox + 7, 7 + u * 7, "green-3")
                    p.px(ox + 10, 7 + u * 7, "orange-5" if u % 2 else "blue-4")
                    u += 1
        elif "whiteboard" in n:
            p.rect(0, 0, w, hgt - 6, "grey-2")
            p.rect(2, 2, w - 4, hgt - 10, "grey-9")
            p.rect(6, 8, int(w * .45), 2, "blue-2")
            p.rect(6, 14, int(w * .6), 2, "blue-2")
            p.rect(6, 20, int(w * .35), 2, "red-3")
            p.rect(0, hgt - 6, w, 4, "grey-4")
        elif "bookshelf" in n:
            p.rect(0, 0, w, hgt, "brown-1")
            p.rect(2, 2, w - 4, hgt - 4, "brown-0")
            shelf = 0
            while 4 + shelf * 20 < hgt - 14:
                for bk in range((w - 8) // 4):
                    col = ["red-3", "blue-3", "green-2", "orange-4"][bk % 4]
                    p.rect(4 + bk * 4, 5 + shelf * 20, 3, 13, col)
                p.rect(3, 18 + shelf * 20, w - 6, 2, "brown-1")
                shelf += 1
        elif "couch" in n:
            p.rect(0, 7, w, 15, "blue-2"); p.rect(0, 3, w, 6, "blue-3")
            p.rect(0, 7, 6, 15, "blue-1"); p.rect(w - 6, 7, 6, 15, "blue-1")
            p.rect(3, 22, 4, 8, "brown-0"); p.rect(w - 7, 22, 4, 8, "brown-0")
        elif "coffee-table" in n:
            p.rect(3, 9, 26, 7, "brown-2"); p.rect(3, 9, 26, 2, "brown-3")
            p.rect(5, 16, 3, 12, "brown-0"); p.rect(24, 16, 3, 12, "brown-0")
        elif "plant" in n:
            py = hgt - 14
            p.rect(10, py, 12, 13, "red-3"); p.rect(10, py, 12, 3, "red-4")
            p.ellipse(16, py - 9, 9, 9, "green-2")
            p.ellipse(13, py - 12, 5, 5, "green-3")
        elif "lamp-desk" in n:
            p.rect(11, 25, 10, 4, "grey-3")
            p.rect(15, 11, 2, 14, "grey-4")
            p.rect(9, 4, 14, 8, "grey-3")
            p.rect(11, 6, 10, 5, "orange-5")
        elif "cooler" in n:
            p.rect(9, 14, 14, hgt - 15, "grey-8")
            p.rect(10, 3, 12, 12, "blue-3"); p.rect(10, 3, 12, 4, "blue-4")
            p.rect(12, 20, 8, 9, "blue-2")
        elif "filing" in n:
            p.rect(4, 1, 24, hgt - 2, "grey-4")
            for d in range(3):
                p.rect(6, 4 + d * 14, 20, 11, "grey-5")
                p.rect(13, 8 + d * 14, 6, 2, "grey-2")
        elif "printer" in n:
            p.rect(3, 10, 26, 17, "grey-7"); p.rect(3, 10, 26, 4, "grey-8")
            p.rect(8, 3, 16, 8, "grey-9")
            p.rect(7, 27, 18, 3, "grey-4")
        elif "poster" in n:
            col = {"1": "blue-3", "2": "red-4", "3": "green-3"}[n[-1]]
            p.rect(3, 3, 26, 26, "grey-2")
            p.rect(5, 5, 22, 22, col)
            p.rect(8, 19, 16, 4, "grey-9")
        elif "window-blind" in n:
            p.rect(2, 2, 28, 28, "grey-2")
            p.rect(4, 4, 24, 24, "blue-3")
            for bl in range(6):
                p.rect(4, 5 + bl * 4, 24, 2, "grey-8")
        elif "clock" in n:
            p.ellipse(16, 16, 11, 11, "grey-2")
            p.ellipse(16, 16, 9, 9, "grey-9")
            p.rect(15, 10, 2, 7, OUT); p.rect(16, 15, 6, 2, OUT)
        elif "terminal" in n:
            p.rect(4, 3, 24, hgt - 6, "grey-2")
            p.rect(6, 5, 20, 18, "green-0")
            p.rect(8, 8, 10, 2, "green-3"); p.rect(8, 12, 14, 2, "green-3")
            p.rect(8, 16, 7, 2, "green-4")
            p.rect(6, hgt - 8, 20, 4, "grey-3")
        else:
            p.rect(2, 2, w - 4, hgt - 4, "grey-5")

        p.outline_alpha()
        p.save("furniture", name)
        made += 1
    return made


# ══════════════════════════════════════════════════════════════ artifacts + ui

ART_COLS = [
    ("grey-7", "grey-5"), ("blue-3", "blue-1"), ("green-3", "green-1"),
    ("orange-4", "orange-2"), ("red-4", "red-2"), ("green-4", "green-2"),
    ("brown-4", "brown-2"), ("blue-4", "blue-2"),
]


def gen_artifacts():
    p = Pix(256, 32)
    for i, (hi, lo) in enumerate(ART_COLS):
        ox = i * 32
        p.rect(ox + 8, 7, 16, 18, lo)
        p.rect(ox + 8, 7, 16, 5, hi)
        p.frame(ox + 8, 7, 16, 18, OUT)
        p.rect(ox + 11, 14, 10, 2, hi)
        p.rect(ox + 11, 18, 6, 2, hi)
        p.px(ox + 22, 23, ACCENT)
    p.save("artifacts", "artifacts-sheet")
    return 1


def gen_ui():
    made = 0
    # 9-slice frames.
    # The border pattern must be CONSTANT along each edge, otherwise stretching
    # the middle row/column smears whatever detail sits there. So all decoration
    # lives inside the corner squares only.
    for name, size, corner in (("ui-dialogue-box", 48, 16), ("ui-name-plate", 36, 12)):
        p = Pix(size, size)
        p.rect(0, 0, size, size, "brown-5")            # parchment fill
        p.frame(0, 0, size, size, "brown-0")           # hard outer edge
        p.frame(1, 1, size - 2, size - 2, "brown-1")   # mid bevel
        p.frame(2, 2, size - 4, size - 4, "brown-2")
        p.frame(3, 3, size - 6, size - 6, "brown-4")   # inner highlight
        # corner studs — inside the corner box, so 9-slice never stretches them
        for cx, cy in ((0, 0), (size - 5, 0), (0, size - 5), (size - 5, size - 5)):
            p.rect(cx + 1, cy + 1, 3, 3, "brown-1")
            p.px(cx + 2, cy + 2, "brown-3")
        p.save("ui", name); made += 1

    p = Pix(32, 16)
    for f in range(2):
        ox, dy = f * 16, f
        for r in range(5):
            p.hline(ox + 3 + r, 4 + dy + r, 10 - r * 2, "brown-0")
        p.hline(ox + 3, 4 + dy, 10, "brown-1")
    p.save("ui", "ui-arrow"); made += 1

    p = Pix(64, 32)
    for f in range(2):
        ox, g = f * 32, f * 2
        p.rect(ox + 13 - g // 2, 5 - g, 6 + g, 14 + g, ACCENT)
        p.rect(ox + 13 - g // 2, 22 - g, 6 + g, 5 + g, ACCENT)
        p.rect(ox + 13 - g // 2, 5 - g, 6 + g, 3, ACCENT_HI)
        p.frame(ox + 12 - g // 2, 4 - g, 8 + g, 16 + g, OUT)
        p.frame(ox + 12 - g // 2, 21 - g, 8 + g, 7 + g, OUT)
    p.save("ui", "ui-prompt-interact"); made += 1

    for name in ("ui-key-e", "ui-key-arrows"):
        p = Pix(32, 32)
        p.rect(4, 5, 24, 22, "grey-2")
        p.rect(6, 7, 20, 17, "grey-8")
        p.rect(6, 7, 20, 3, "grey-9")
        p.rect(6, 24, 20, 3, "grey-6")
        p.frame(4, 5, 24, 22, OUT)
        if name.endswith("-e"):
            p.rect(12, 10, 8, 2, OUT); p.rect(12, 10, 2, 11, OUT)
            p.rect(12, 14, 6, 2, OUT); p.rect(12, 19, 8, 2, OUT)
        else:
            p.rect(15, 10, 2, 11, OUT); p.rect(12, 13, 8, 2, OUT)
            p.px(15, 9, OUT); p.px(16, 9, OUT)
        p.save("ui", name); made += 1

    p = Pix(48, 16)
    p.rect(2, 3, 11, 10, "grey-7"); p.rect(4, 5, 7, 6, "green-2")
    p.frame(2, 3, 11, 10, OUT)
    for a, b in ((18, 4), (26, 4), (18, 10), (26, 10)):
        p.rect(a, b, 3, 2, "grey-8")
    p.rect(21, 7, 4, 2, "grey-8")
    p.rect(34, 5, 4, 6, "grey-8"); p.rect(38, 3, 3, 10, "grey-8")
    p.rect(42, 5, 2, 6, "green-3")
    p.save("ui", "ui-icons"); made += 1
    return made


# ══════════════════════════════════════════════════════════════ main

GROUPS = {
    "terrain": gen_terrain, "player": gen_chars, "buildings": gen_buildings,
    "props": gen_props, "portraits": gen_portraits, "interiors": gen_interiors,
    "furniture": gen_furniture, "artifacts": gen_artifacts, "ui": gen_ui,
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only")
    a = ap.parse_args()
    total = 0
    for key, fn in GROUPS.items():
        if a.only and a.only != key:
            continue
        n = fn()
        total += n
        print(f"  {key:12s} {n:>3} canvas{'es' if n != 1 else ''}")
    print(f"\n{total} canvases written to art/")


if __name__ == "__main__":
    main()
