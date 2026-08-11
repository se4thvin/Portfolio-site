"""Shared palette loading for the art pipeline scripts."""

import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PALETTE_DIR = os.path.join(ROOT, "palette")

_ENTRY = re.compile(r"^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s+(.*))?$")


def load_gpl(path):
    """Parse a GIMP palette. Returns [(rgb_tuple, label), ...] in file order."""
    out = []
    with open(path) as f:
        for line in f:
            line = line.rstrip("\n")
            if not line or line.startswith("#"):
                continue
            if line.startswith(("GIMP Palette", "Name:", "Columns:")):
                continue
            m = _ENTRY.match(line)
            if m:
                r, g, b = (int(m.group(i)) for i in (1, 2, 3))
                out.append(((r, g, b), (m.group(4) or "").strip()))
    return out


def state_path(state):
    return os.path.join(PALETTE_DIR, f"apollo-{state}.gpl")


def load_state(state, drop_sentinel=True):
    """Load one lighting state. Drops the index-0 transparent sentinel."""
    entries = load_gpl(state_path(state))
    return entries[1:] if drop_sentinel else entries


def hexstr(rgb):
    return "%02x%02x%02x" % rgb
