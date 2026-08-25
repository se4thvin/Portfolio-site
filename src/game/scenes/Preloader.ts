import * as Phaser from "phaser";

import { ASSET_BASE, CHAR_SHEETS, INTERIOR_KEYS, MAP_KEYS, PROP_KEYS, UI_KEYS } from "../manifest";

/**
 * Loads everything up front and creates every animation once.
 *
 * Animations live on the Game, not the Scene — creating them in World would warn
 * on every single map transition. The Loader also silently skips keys already in
 * the cache, so a scene restart costs nothing here.
 */
export class Preloader extends Phaser.Scene {
  constructor() {
    super("Preloader");
  }

  init() {
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, 320, 20).setStrokeStyle(1, 0xebede9);
    const bar = this.add
      .rectangle(width / 2 - 158, height / 2, 2, 16, 0xc65197)
      .setOrigin(0, 0.5);
    this.add
      .text(width / 2, height / 2 - 26, "loading the world", {
        fontFamily: "monospace",
        fontSize: "11px",
        color: "#819796",
      })
      .setOrigin(0.5);

    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => {
      bar.width = 2 + 312 * p;
    });
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (f: Phaser.Loader.File) => {
      // A silently-failed tilemap surfaces three frames later as a cryptic
      // addTilesetImage null crash. Fail loudly here instead.
      console.error(`[Preloader] failed to load ${f.key} from ${f.url}`);
    });
  }

  preload() {
    // Leading slash, NOT a relative path: next.config sets trailingSlash:true so
    // the route is /world/ and relative asset URLs would resolve to /world/... and 404.
    this.load.setPath(ASSET_BASE);

    for (const state of ["day", "night"] as const) {
      for (const k of CHAR_SHEETS) {
        this.load.spritesheet(`${state}:${k}`, `${state}/${k}.png`, {
          frameWidth: 32,
          frameHeight: 64,
        });
      }
      for (const k of PROP_KEYS) this.load.image(`${state}:${k}`, `${state}/${k}.png`);
      this.load.image(`${state}:tiles-terrain`, `${state}/tiles/terrain-main.png`);
    }

    for (const k of CHAR_SHEETS) {
      this.load.spritesheet(`interior:${k}`, `day/${k}.png`, {
        frameWidth: 32,
        frameHeight: 64,
      });
    }
    for (const k of INTERIOR_KEYS) this.load.image(`interior:${k}`, `interior/${k}.png`);
    for (const k of ["int-series", "int-apple", "int-projects"]) {
      this.load.image(`interior:tiles-${k}`, `interior/tiles/${k}.png`);
    }

    this.load.spritesheet("artifacts", "day/artifacts-sheet.png", {
      frameWidth: 32,
      frameHeight: 32,
    });
    for (const k of UI_KEYS) this.load.image(k, `day/${k}.png`);
    for (const k of Object.keys(MAP_KEYS)) {
      this.load.tilemapTiledJSON(`map-${k}`, `maps/${k}.json`);
    }
  }

  create() {
    const DIRS = [
      { name: "down", row: 0 },
      { name: "left", row: 1 },
      { name: "up", row: 2 },
    ] as const;

    for (const state of ["day", "night", "interior"] as const) {
      for (const sheet of CHAR_SHEETS) {
        const tex = `${state}:${sheet}`;
        for (const { name, row } of DIRS) {
          const walk = `${tex}-walk-${name}`;
          if (!this.anims.exists(walk)) {
            this.anims.create({
              key: walk,
              frames: this.anims.generateFrameNumbers(tex, {
                start: row * 4,
                end: row * 4 + 3,
              }),
              frameRate: 8,
              repeat: -1,
            });
          }
          const idle = `${tex}-idle-${name}`;
          if (!this.anims.exists(idle)) {
            this.anims.create({
              key: idle,
              frames: [{ key: tex, frame: 12 + DIRS.findIndex((d) => d.name === name) }],
              frameRate: 1,
            });
          }
        }
      }
    }

    this.scene.start("World", { map: "town", spawn: "start", state: "day" });
  }
}
