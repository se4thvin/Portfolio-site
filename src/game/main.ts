import * as Phaser from "phaser";

import { Boot } from "./scenes/Boot";
import { Preloader } from "./scenes/Preloader";
import { World } from "./scenes/World";

export const VIEW_W = 640;
export const VIEW_H = 360;

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  backgroundColor: "#090a14",

  // Rounded pixel art: sets antialias=false and roundPixels=true, and applies
  // image-rendering:pixelated to the canvas. Camera zoom must stay an integer
  // (we leave it at 1) or v4 silently disables all pixel rounding.
  pixelArt: true,

  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: VIEW_W,
    height: VIEW_H,
  },

  physics: {
    default: "arcade",
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },

  input: {
    keyboard: true,
    activePointers: 3, // d-pad + action button held at once
  },

  scene: [Boot, Preloader, World],
};

export default function StartGame(parent: string) {
  return new Phaser.Game({ ...config, parent });
}
