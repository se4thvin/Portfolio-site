"use client";

import dynamic from "next/dynamic";

import { DialogueOverlay } from "@/components/game/DialogueOverlay";
import { Controls, Hud } from "@/components/game/Hud";
import { TouchControls } from "@/components/game/TouchControls";

// ssr:false is forbidden in Server Components, which is the whole reason this
// 'use client' wrapper exists. Phaser touches `window` at module-evaluation
// time and hard-crashes any server render.
const PhaserGame = dynamic(
  () => import("@/game/PhaserGame").then((m) => m.PhaserGame),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full w-full place-items-center font-mono text-xs text-[#577277]">
        loading the world…
      </div>
    ),
  }
);

export default function WorldClient() {
  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#090a14]">
      <PhaserGame />
      <Hud />
      <Controls />
      <DialogueOverlay />
      <TouchControls />
    </main>
  );
}
