"use client";

import { forwardRef, useEffect, useLayoutEffect, useRef } from "react";
import type * as Phaser from "phaser";

import { EventBus } from "./EventBus";
import StartGame from "./main";

export interface IRefPhaserGame {
  game: Phaser.Game | null;
  scene: Phaser.Scene | null;
}

interface Props {
  currentActiveScene?: (scene: Phaser.Scene) => void;
}

/**
 * Module-scoped so the instance survives React 19 StrictMode's
 * mount -> unmount -> remount in dev.
 *
 * A ref-based guard is NOT enough: the cleanup nulls the ref, so the remount
 * builds a SECOND Game. Because Game.destroy() only sets pendingDestroy and
 * tears down on the next frame, game A's teardown then runs after game B was
 * constructed and pulls the rug out from under it — the symptom is a live game
 * loop whose Boot scene never hands off to Preloader, and "Phaser v4.2.1"
 * logged twice on a single page load.
 *
 * Deferring the destroy by a macrotask lets the immediate remount cancel it, so
 * exactly one Game ever exists. This also sidesteps Phaser issue #7296, where
 * repeatedly destroying and recreating a Game leaks TilemapLayer memory.
 */
let gameSingleton: Phaser.Game | null = null;
let destroyTimer: ReturnType<typeof setTimeout> | null = null;

export const PhaserGame = forwardRef<IRefPhaserGame, Props>(function PhaserGame(
  { currentActiveScene },
  ref
) {
  const game = useRef<Phaser.Game | null>(null);

  useLayoutEffect(() => {
    if (destroyTimer !== null) {
      clearTimeout(destroyTimer);
      destroyTimer = null;
    }

    if (gameSingleton === null) {
      gameSingleton = StartGame("game-container");
    } else {
      // Reusing across a remount: React replaced the container node, so the
      // existing canvas has to be re-parented or it renders into a detached div.
      const parent = document.getElementById("game-container");
      const canvas = gameSingleton.canvas;
      if (parent && canvas && canvas.parentElement !== parent) {
        parent.appendChild(canvas);
      }
    }

    game.current = gameSingleton;
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __game?: Phaser.Game }).__game = gameSingleton;
    }
    if (typeof ref === "function") ref({ game: game.current, scene: null });
    else if (ref) ref.current = { game: game.current, scene: null };

    return () => {
      destroyTimer = setTimeout(() => {
        // destroy(true) removes the canvas. NEVER destroy(true, true) —
        // noReturn frees the core plugins and no further Game can be created.
        gameSingleton?.destroy(true);
        gameSingleton = null;
        destroyTimer = null;
      }, 0);
      game.current = null;
    };
  }, [ref]);

  useEffect(() => {
    const handler = (scene: Phaser.Scene) => {
      currentActiveScene?.(scene);
      if (typeof ref === "function") ref({ game: game.current, scene });
      else if (ref) ref.current = { game: game.current, scene };
    };
    EventBus.on("current-scene-ready", handler);
    // Pass the handler so a second listener elsewhere isn't silently removed —
    // the official template's removeListener(event) with no handler drops all.
    return () => {
      EventBus.off("current-scene-ready", handler);
    };
  }, [currentActiveScene, ref]);

  return <div id="game-container" className="h-full w-full" />;
});
