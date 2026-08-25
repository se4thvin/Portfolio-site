"use client";

import { useEffect } from "react";

import { touchAxis } from "@/game/input/touchAxis";

/**
 * A DOM d-pad over the canvas rather than an in-canvas joystick plugin.
 * Zero bundle cost, styled with the site's own tokens, real buttons with
 * labels, and safe-area handling for free. A tile-walker wants digital
 * 4-way input anyway, which is the one thing an analog stick is worse at.
 */
type Dir = "up" | "down" | "left" | "right";

const BTN =
  "pointer-events-auto flex items-center justify-center border-2 border-[#394a50] " +
  "bg-[#202e37]/85 text-[#c7cfcc] active:bg-[#c65197] active:text-[#10141f] " +
  "font-mono text-lg select-none touch-none";

export function TouchControls() {
  useEffect(() => {
    const clear = () => touchAxis.reset();
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      touchAxis.reset();
    };
  }, []);

  const hold = (dir: Dir) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      // Without capture, sliding a thumb off the button never fires pointerup
      // and the player walks forever.
      e.currentTarget.setPointerCapture(e.pointerId);
      touchAxis.press(dir, true);
    },
    onPointerUp: () => touchAxis.press(dir, false),
    onPointerCancel: () => touchAxis.press(dir, false),
    style: { touchAction: "none" as const },
  });

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-between p-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
      <div className="grid grid-cols-3 grid-rows-3 gap-1">
        <span />
        <button className={`${BTN} h-12 w-12`} aria-label="Up" {...hold("up")}>▲</button>
        <span />
        <button className={`${BTN} h-12 w-12`} aria-label="Left" {...hold("left")}>◀</button>
        <span />
        <button className={`${BTN} h-12 w-12`} aria-label="Right" {...hold("right")}>▶</button>
        <span />
        <button className={`${BTN} h-12 w-12`} aria-label="Down" {...hold("down")}>▼</button>
        <span />
      </div>
      <button
        className={`${BTN} h-16 w-16 rounded-full text-sm font-bold`}
        aria-label="Interact"
        onPointerDown={() => touchAxis.queueInteract()}
        style={{ touchAction: "none" }}
      >
        E
      </button>
    </div>
  );
}
