import EventEmitter from "eventemitter3";

/**
 * The React <-> Phaser bridge.
 *
 * Deliberately built on eventemitter3 rather than Phaser.Events.EventEmitter,
 * even though the latter is just a subclass of it. Importing anything from
 * `phaser` here would pull the engine into every React component that touches
 * the bus — and Phaser reads `window` at module-evaluation time, so the /world
 * prerender crashes with "window is not defined" no matter what `ssr:false` says
 * about the canvas itself. Keeping the bus dependency-free means the React side
 * never loads the engine.
 *
 * This is a module singleton: NOT owned by the Game or by any Scene, and NOT
 * torn down when either is destroyed. Every `EventBus.on` registered inside a
 * Scene must be removed on Phaser.Scenes.Events.SHUTDOWN or it leaks across
 * scene restarts — which happens on every map transition here.
 */
export const EventBus = new EventEmitter();

export type DialoguePage = { text: string };

export type DialoguePayload = {
  id: string;
  speaker: string;
  role: string;
  portrait: string;
  pages: DialoguePage[];
};

export type HudPayload = {
  map: string;
  state: LightingState;
  visited: number;
  total: number;
};

export type LightingState = "day" | "night";
