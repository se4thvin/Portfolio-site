"""
Minimal pixel-drawing library for the placeholder art generator.

Every colour comes from apollo-day.gpl by ramp name, so nothing can go
off-palette by construction — the same guarantee Pixquare's Indexed mode gives,
enforced here in code instead.
"""

import os

from PIL import Image

from palette_io import ROOT, load_state

# name -> "#rrggbb", e.g. P["green-2"]
P = {label: "#%02x%02x%02x" % rgb for rgb, label in load_state("day")}
RGB = {label: rgb for rgb, label in load_state("day")}

# Material shorthands. Assigned once here so every asset shades identically.
OUT = "grey-0"                                     # universal outline
GRASS = ["green-1", "green-2", "green-3", "green-4"]
DIRT = ["brown-0", "brown-1", "brown-2"]
STONE = ["grey-3", "grey-4", "grey-5", "grey-6", "grey-7"]
WOOD = ["brown-0", "brown-1", "brown-2", "brown-3"]
PLASTER = ["brown-2", "brown-3", "brown-4", "brown-5"]
BRICK = ["red-1", "red-2", "red-3", "red-4"]
GLASS = ["blue-1", "blue-2", "blue-3", "blue-4"]
METAL = ["grey-2", "grey-3", "grey-5", "grey-7"]
SKIN = ["brown-1", "brown-2", "brown-3", "brown-4"]
WATER = ["blue-1", "blue-2", "blue-3"]
ACCENT = "magenta-4"
ACCENT_HI = "magenta-5"
ACCENT_LO = "magenta-3"


def h(x, y, s=0):
    """Deterministic 0..1 noise. Same input, same pixel, every run."""
    n = (x * 374761393 + y * 668265263 + s * 1442695040) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFFFF) / 0xFFFFFFFF


class Pix:
    """An RGBA pixel canvas that only accepts palette names."""

    def __init__(self, w, hgt):
        self.w, self.h = w, hgt
        self.d = [None] * (w * hgt)

    # ---- primitives ----
    def px(self, x, y, c):
        if c is None:
            return
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            self.d[y * self.w + x] = c

    def get(self, x, y):
        x, y = int(x), int(y)
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.d[y * self.w + x]
        return None

    def rect(self, x, y, w, hgt, c):
        for j in range(int(hgt)):
            for i in range(int(w)):
                self.px(x + i, y + j, c)

    def frame(self, x, y, w, hgt, c):
        self.rect(x, y, w, 1, c)
        self.rect(x, y + hgt - 1, w, 1, c)
        self.rect(x, y, 1, hgt, c)
        self.rect(x + w - 1, y, 1, hgt, c)

    def hline(self, x, y, w, c):
        self.rect(x, y, w, 1, c)

    def vline(self, x, y, hgt, c):
        self.rect(x, y, 1, hgt, c)

    def ellipse(self, cx, cy, rx, ry, c):
        for j in range(int(-ry), int(ry) + 1):
            for i in range(int(-rx), int(rx) + 1):
                if (i / rx) ** 2 + (j / ry) ** 2 <= 1.0:
                    self.px(cx + i, cy + j, c)

    def noise(self, x, y, w, hgt, base, light, dark, seed=0, lp=0.10, dp=0.07):
        """Speckled fill — the workhorse for grass, path, water, plaster."""
        for j in range(int(hgt)):
            for i in range(int(w)):
                v = h(x + i, y + j, seed)
                c = base
                if v < lp:
                    c = light
                elif v > 1.0 - dp:
                    c = dark
                self.px(x + i, y + j, c)

    def dither(self, x, y, w, hgt, c, step=2, phase=0):
        """Checkerboard overlay — soft transitions without leaving the ramp."""
        for j in range(int(hgt)):
            for i in range(int(w)):
                if (i + j + phase) % step == 0:
                    self.px(x + i, y + j, c)

    def outline_alpha(self, c=OUT):
        """Trace a 1px outline around every opaque region. Reads at 32px."""
        add = []
        for y in range(self.h):
            for x in range(self.w):
                if self.get(x, y) is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if self.get(x + dx, y + dy) is not None:
                        add.append((x, y))
                        break
        for x, y in add:
            self.px(x, y, c)

    def shade_bottom(self, x, y, w, hgt, c, rows=2):
        self.rect(x, y + hgt - rows, w, rows, c)

    def blit(self, other, ox, oy):
        for y in range(other.h):
            for x in range(other.w):
                c = other.get(x, y)
                if c is not None:
                    self.px(ox + x, oy + y, c)

    # ---- output ----
    def image(self):
        img = Image.new("RGBA", (self.w, self.h), (0, 0, 0, 0))
        px = img.load()
        for y in range(self.h):
            for x in range(self.w):
                c = self.d[y * self.w + x]
                if c is None:
                    continue
                if c not in RGB:
                    raise ValueError(f"off-palette colour used: {c!r}")
                r, g, b = RGB[c]
                px[x, y] = (r, g, b, 255)
        return img

    def save(self, group, name):
        d = os.path.join(ROOT, "art", group)
        os.makedirs(d, exist_ok=True)
        path = os.path.join(d, name + ".png")
        self.image().save(path)
        return path
