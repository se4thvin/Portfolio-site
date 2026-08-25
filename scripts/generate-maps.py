#!/usr/bin/env python3
"""
Generate Tiled-format JSON maps for the town and three interiors.

Written by script rather than painted in Tiled so the demo world is
reproducible, but the output is ordinary Tiled JSON — open it in Tiled and edit
by hand at any point, nothing here is a private format.

Conventions the engine relies on (see the spec):
  * Doors / spawns / NPCs are RECTANGLE objects, never tile objects, so
    x,y is always top-left and there is no bottom-left surprise.
  * Tile collision comes from a boolean `collides` property in the tileset,
    not from tile indices.
  * Sprite objects carry a `sprite` property naming the texture key; the engine
    places them at bottom-centre so depth sorting and Tiled placement agree.
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from artlib import h
from palette_io import ROOT

T = 32
OUT = os.path.join(ROOT, "public", "game", "v1", "maps")

# terrain slot -> tile index (row*8 + col), +1 for gid
S = {}
spec = json.load(open(os.path.join(ROOT, "art", "canvas-spec.json")))
for r, row in enumerate(spec["terrain_slots"]):
    for c, n in enumerate(row):
        if n != "-":
            S[n] = r * 8 + c
INT_S = {}
for r, row in enumerate(spec["interior_slots"]):
    for c, n in enumerate(row):
        if n != "-":
            INT_S[n] = r * 4 + c

GID = lambda name: S[name] + 1
IGID = lambda name: INT_S[name] + 1

WATER_TILES = [S[k] for k in S if k.startswith("water")]


def tileset(name, image, cols, rows, collide_ids=()):
    return {
        "columns": cols,
        "firstgid": 1,
        "image": image,
        "imagewidth": cols * (T + 2),
        "imageheight": rows * (T + 2),
        "margin": 1,
        "spacing": 2,
        "name": name,
        "tilecount": cols * rows,
        "tilewidth": T,
        "tileheight": T,
        "tiles": [
            {"id": i, "properties": [{"name": "collides", "type": "bool", "value": True}]}
            for i in sorted(collide_ids)
        ],
    }


def tilelayer(name, data, w, hgt, lid):
    return {"data": data, "height": hgt, "width": w, "id": lid, "name": name,
            "opacity": 1, "type": "tilelayer", "visible": True, "x": 0, "y": 0}


def objectgroup(name, objects, lid):
    return {"draworder": "topdown", "id": lid, "name": name, "objects": objects,
            "opacity": 1, "type": "objectgroup", "visible": True, "x": 0, "y": 0}


_oid = [0]


def obj(name, x, y, w, hgt, props=None, otype=""):
    _oid[0] += 1
    o = {"id": _oid[0], "name": name, "type": otype, "rotation": 0,
         "visible": True, "x": x, "y": y, "width": w, "height": hgt}
    if props:
        o["properties"] = [
            {"name": k, "type": "bool" if isinstance(v, bool) else
                        ("int" if isinstance(v, int) else "string"), "value": v}
            for k, v in props.items()]
    return o


def wrap(w, hgt, tilesets, layers):
    return {"compressionlevel": -1, "infinite": False, "orientation": "orthogonal",
            "renderorder": "right-down", "tiledversion": "1.10.2", "version": "1.10",
            "type": "map", "tilewidth": T, "tileheight": T, "width": w, "height": hgt,
            "nextlayerid": len(layers) + 1, "nextobjectid": _oid[0] + 1,
            "tilesets": tilesets, "layers": layers}


# ═══════════════════════════════════════════════════════════ town

BUILDINGS = [
    # key, sprite, tile x, tile y, tiles wide, tiles tall, door sprite, enterable target
    ("series",     "bld-series",     4, 3, 4, 5, "bld-series-door",     "int-series"),
    ("apple",      "bld-apple",     29, 3, 4, 5, "bld-apple-door",      "int-apple"),
    ("coursebite", "bld-coursebite", 4, 21, 3, 4, "bld-coursebite-door", None),
    ("utd",        "bld-utd",       29, 20, 4, 5, "bld-utd-door",        None),
    ("projects",   "bld-projects",  23, 20, 3, 5, "bld-projects-door",   "int-projects"),
]

NPCS = [
    ("series-lead",          10, 9),
    ("apple-mentor",         27, 9),
    ("coursebite-cofounder",  9, 25),
    ("utd-professor",        27, 25),
    ("vintage-eng",          16, 12),
]

def off_road(tx, ty):
    """Roads are cols 18-21 and rows 14-17. Nothing decorative belongs on them."""
    return tx not in VROAD and ty not in HROAD


PROPS = [
    ("prop-fountain", 13, 8), ("prop-bench", 12, 12), ("prop-bench", 24, 12),
    ("prop-tree-oak", 2, 8), ("prop-tree-oak", 36, 8), ("prop-tree-pine", 2, 12),
    ("prop-tree-pine", 36, 12), ("prop-tree-oak", 9, 20), ("prop-tree-pine", 30, 20),
    ("prop-lamp", 17, 12), ("prop-lamp", 22, 12), ("prop-lamp", 17, 19), ("prop-lamp", 22, 19),
    ("prop-sign", 17, 8), ("prop-bulletin", 15, 20), ("prop-bike-rack", 25, 8),
    ("prop-bush", 8, 12), ("prop-bush", 31, 12), ("prop-rock-lg", 34, 25),
    ("prop-mailbox", 12, 19), ("prop-planter", 26, 19), ("prop-bin", 27, 12),
    ("prop-hedge", 6, 12), ("prop-hedge", 33, 12),
]

W, H = 40, 30
VROAD = range(18, 22)
HROAD = range(14, 18)


def town():
    ground, decor = [], []
    for y in range(H):
        for x in range(W):
            on_v, on_h = x in VROAD, y in HROAD
            if on_v or on_h:
                g = GID("path-0%d" % (1 + int(h(x, y, 5) * 3) % 3))
            else:
                g = GID("grass-0%d" % (1 + int(h(x, y, 1) * 4) % 4))
            ground.append(g)

            d = 0
            if not (on_v or on_h):
                v = h(x, y, 77)
                if v > .975:
                    d = GID("grass-flower")
                elif v > .962:
                    d = GID("grass-rock")
                elif v > .950:
                    d = GID("grass-patch")
            decor.append(d)

    # path edge tiles where road meets grass
    def idx(x, y):
        return y * W + x
    for y in range(H):
        for x in range(W):
            on_v, on_h = x in VROAD, y in HROAD
            if not (on_v or on_h):
                continue
            left = (x - 1 in VROAD) or on_h
            right = (x + 1 in VROAD) or on_h
            up = (y - 1 in HROAD) or on_v
            down = (y + 1 in HROAD) or on_v
            key = None
            if not up and not left:
                key = "path-nw"
            elif not up and not right:
                key = "path-ne"
            elif not down and not left:
                key = "path-sw"
            elif not down and not right:
                key = "path-se"
            elif not up:
                key = "path-n"
            elif not down:
                key = "path-s"
            elif not left:
                key = "path-w"
            elif not right:
                key = "path-e"
            if key:
                ground[idx(x, y)] = GID(key)

    collision, objects, doors, spawns, npcs = [], [], [], [], []

    spawns.append(obj("start", 19 * T, 19 * T, T, T))
    spawns.append(obj("from-series", 5 * T, 9 * T, T, T))
    spawns.append(obj("from-apple", 30 * T, 9 * T, T, T))
    spawns.append(obj("from-projects", 24 * T, 26 * T, T, T))

    for key, sprite, tx, ty, tw, th, dsprite, target in BUILDINGS:
        px, py = tx * T, ty * T
        pw, ph = tw * T, th * T
        objects.append(obj(key, px, py + ph - 1, pw, 1, {"sprite": sprite, "depthBase": True}))
        # collide with the lower 2 tiles of the facade; you can walk behind the roof
        collision.append(obj(key + "-wall", px, py + ph - 2 * T, pw, 2 * T))
        # door sprite sits in the facade recess
        dx = px + (pw - T) // 2
        dy = py + ph - 48
        objects.append(obj(key + "-door", dx, dy + 48 - 1, T, 1,
                           {"sprite": dsprite, "depthBase": True}))
        if target:
            doors.append(obj(key + "-entry", dx, py + ph, T, T,
                             {"targetMap": target, "targetSpawn": "entry"}))

    for name, tx, ty in NPCS:
        npcs.append(obj(name, tx * T, ty * T, T, T, {"npc": name}))

    for sprite, tx, ty in PROPS:
        assert off_road(tx, ty), f"{sprite} at ({tx},{ty}) is on the road"
        objects.append(obj(sprite, tx * T, ty * T, T, 1, {"sprite": sprite, "depthBase": True}))
        if sprite in ("prop-fountain",):
            collision.append(obj("c", tx * T - 32, ty * T - 24, 96, 28))
        elif "tree" in sprite:
            collision.append(obj("c", tx * T - 4, ty * T - 12, 40, 12))
        elif sprite in ("prop-bench", "prop-bulletin", "prop-bike-rack", "prop-rock-lg", "prop-hedge"):
            collision.append(obj("c", tx * T - 16, ty * T - 14, 64, 14))

    # map border
    collision.append(obj("edge-n", 0, -T, W * T, T))
    collision.append(obj("edge-s", 0, H * T, W * T, T))
    collision.append(obj("edge-w", -T, 0, T, H * T))
    collision.append(obj("edge-e", W * T, 0, T, H * T))

    ts = tileset("terrain", "tiles/terrain-main.png", 8, 8, WATER_TILES)
    layers = [
        tilelayer("Ground", ground, W, H, 1),
        tilelayer("Decor", decor, W, H, 2),
        objectgroup("Collision", collision, 3),
        objectgroup("Objects", objects, 4),
        objectgroup("Doors", doors, 5),
        objectgroup("Spawns", spawns, 6),
        objectgroup("NPCs", npcs, 7),
    ]
    return wrap(W, H, [ts], layers)


# ═══════════════════════════════════════════════════════════ interiors

INTERIORS = {
    "int-series": dict(w=20, h=13, title="Series", npc="series-agent",
                       furn=[("furn-desk", 3, 4), ("furn-chair", 3, 5),
                             ("furn-monitor-dual", 3, 3), ("furn-server-rack", 12, 3),
                             ("furn-server-rack-wide", 9, 3), ("furn-whiteboard", 6, 2),
                             ("furn-plant-lg", 14, 8), ("furn-couch", 10, 8),
                             ("furn-coffee-table", 12, 9), ("furn-terminal", 1, 4)]),
    "int-apple": dict(w=20, h=13, title="Apple", npc="apple-engineer",
                      furn=[("furn-desk", 4, 4), ("furn-chair", 4, 5),
                            ("furn-monitor", 4, 3), ("furn-server-rack", 13, 4),
                            ("furn-whiteboard-full", 7, 2), ("furn-filing", 1, 4),
                            ("furn-plant-sm", 14, 8), ("furn-printer", 11, 8),
                            ("furn-water-cooler", 2, 8), ("furn-clock", 8, 2)]),
    "int-projects": dict(w=20, h=13, title="Projects", npc="project-demo",
                         furn=[("furn-desk", 5, 4), ("furn-chair", 5, 5),
                               ("furn-monitor", 5, 3), ("furn-bookshelf-wide", 2, 3),
                               ("furn-bookshelf", 12, 3), ("furn-poster-01", 8, 2),
                               ("furn-poster-02", 10, 2), ("furn-poster-03", 6, 2),
                               ("furn-plant-lg", 14, 8), ("furn-lamp-desk", 7, 4)]),
}

ARTIFACTS = {"int-series": 1, "int-apple": 0, "int-projects": 4}


def interior(key):
    cfg = INTERIORS[key]
    w, hgt = cfg["w"], cfg["h"]
    floor, walls = [], []
    for y in range(hgt):
        for x in range(w):
            floor.append(IGID("floor-0%d" % (1 + int(h(x, y, 9) * 3) % 3)))
            g = 0
            if y == 0:
                g = IGID("wall-top")
            elif y == 1:
                g = IGID("wall-upper")
            elif y == 2:
                g = IGID("wall-lower")
            elif x == 0:
                g = IGID("wall-corner-l")
            elif x == w - 1:
                g = IGID("wall-corner-r")
            walls.append(g)
    # a window and a door back out
    walls[1 * w + 4] = IGID("window-in")
    walls[1 * w + 11] = IGID("window-in")
    walls[2 * w + w // 2] = IGID("door-in")
    floor[3 * w + 6] = IGID("rug")
    floor[3 * w + 7] = IGID("rug")

    collision, objects, doors, spawns, npcs = [], [], [], [], []
    # Two tiles clear of the exit trigger. Spawning flush against it means the
    # player's feet box touches the zone on frame one and can bounce straight
    # back outside.
    spawns.append(obj("entry", (w // 2) * T, (hgt - 4) * T, T, T))
    collision.append(obj("wall-top", 0, 0, w * T, 3 * T))
    collision.append(obj("wall-l", 0, 0, T, hgt * T))
    collision.append(obj("wall-r", (w - 1) * T, 0, T, hgt * T))
    collision.append(obj("wall-b", 0, (hgt - 1) * T, w * T, T))
    doors.append(obj("exit", (w // 2) * T, (hgt - 2) * T, T, T,
                     {"targetMap": "town", "targetSpawn": "from-" + key.replace("int-", "")}))

    for sprite, tx, ty in cfg["furn"]:
        objects.append(obj(sprite, tx * T, ty * T, T, 1, {"sprite": sprite, "depthBase": True}))
        collision.append(obj("c", tx * T - 8, ty * T - 12, 48, 12))

    npcs.append(obj(cfg["npc"], (w // 2 + 3) * T, 6 * T, T, T, {"npc": cfg["npc"]}))
    objects.append(obj("artifact", (w - 3) * T, 5 * T, T, 1,
                       {"sprite": "artifacts-sheet", "frame": ARTIFACTS[key],
                        "artifact": True, "depthBase": True}))

    ts = tileset("interior", "tiles/%s.png" % key, 4, 4)
    layers = [
        tilelayer("Floor", floor, w, hgt, 1),
        tilelayer("Walls", walls, w, hgt, 2),
        objectgroup("Collision", collision, 3),
        objectgroup("Objects", objects, 4),
        objectgroup("Doors", doors, 5),
        objectgroup("Spawns", spawns, 6),
        objectgroup("NPCs", npcs, 7),
    ]
    return wrap(w, hgt, [ts], layers)


def main():
    os.makedirs(OUT, exist_ok=True)
    maps = {"town": town()}
    for k in INTERIORS:
        _oid[0] = 0
        maps[k] = interior(k)
    for name, m in maps.items():
        path = os.path.join(OUT, name + ".json")
        json.dump(m, open(path, "w"), separators=(",", ":"))
        objs = sum(len(l["objects"]) for l in m["layers"] if l["type"] == "objectgroup")
        print(f"  {name:14s} {m['width']}x{m['height']}  "
              f"{len([l for l in m['layers'] if l['type']=='tilelayer'])} tile layers, {objs} objects")
    print(f"\nwrote {len(maps)} maps to public/game/v1/maps/")


if __name__ == "__main__":
    main()
