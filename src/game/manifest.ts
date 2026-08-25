/**
 * Asset keys and map wiring.
 *
 * ASSET_BASE is env-prefixable so a future basePath deploy keeps working:
 * Next's assetPrefix does NOT rewrite loader URLs, because Phaser is not
 * Next-aware. The /v1/ segment is deliberate cache-busting — files in public/
 * are served with max-age=0 and no content hash, so a redrawn tileset would
 * otherwise serve stale to returning visitors.
 */
export const ASSET_BASE = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/game/v1`;

export const CHAR_SHEETS = [
  "player-sheet",
  "npc-series-lead",
  "npc-apple-mentor",
  "npc-coursebite-cofounder",
  "npc-utd-professor",
  "npc-vintage-eng",
  "npc-series-agent",
  "npc-apple-engineer",
  "npc-project-demo",
] as const;

export const PROP_KEYS = [
  "bld-series", "bld-apple", "bld-coursebite", "bld-utd", "bld-projects",
  "bld-series-door", "bld-apple-door", "bld-projects-door",
  "bld-coursebite-door", "bld-utd-door",
  "prop-tree-oak", "prop-tree-pine", "prop-bush", "prop-hedge",
  "prop-rock-sm", "prop-rock-lg", "prop-bench", "prop-lamp", "prop-sign",
  "prop-mailbox", "prop-planter", "prop-bike-rack", "prop-bin",
  "prop-bulletin", "prop-fountain",
] as const;

export const INTERIOR_KEYS = [
  "furn-desk", "furn-desk-l", "furn-chair", "furn-chair-side",
  "furn-monitor", "furn-monitor-dual", "furn-server-rack", "furn-server-rack-wide",
  "furn-whiteboard", "furn-whiteboard-full", "furn-bookshelf", "furn-bookshelf-wide",
  "furn-couch", "furn-coffee-table", "furn-plant-sm", "furn-plant-lg",
  "furn-lamp-desk", "furn-water-cooler", "furn-filing", "furn-printer",
  "furn-poster-01", "furn-poster-02", "furn-poster-03",
  "furn-window-blind", "furn-clock", "furn-terminal",
] as const;

export const UI_KEYS = [
  "ui-dialogue-box", "ui-name-plate", "ui-arrow",
  "ui-prompt-interact", "ui-key-e", "ui-key-arrows", "ui-icons",
] as const;

export type MapKey = "town" | "int-series" | "int-apple" | "int-projects";

/** tileset name inside the Tiled JSON -> texture key suffix */
export const MAP_KEYS: Record<MapKey, { tileset: string; tiles: string; interior: boolean; title: string }> = {
  town: { tileset: "terrain", tiles: "tiles-terrain", interior: false, title: "Town" },
  "int-series": { tileset: "interior", tiles: "tiles-int-series", interior: true, title: "Series" },
  "int-apple": { tileset: "interior", tiles: "tiles-int-apple", interior: true, title: "Apple" },
  "int-projects": { tileset: "interior", tiles: "tiles-int-projects", interior: true, title: "Projects Lab" },
};
