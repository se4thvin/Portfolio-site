"use client";

import { useCallback, useEffect, useState } from "react";

import { EventBus } from "@/game/EventBus";
import { ASSET_BASE } from "@/game/manifest";

type Payload = {
  id: string;
  speaker: string;
  role: string;
  portrait: string;
  pages: string[];
};

export function DialogueOverlay() {
  const [d, setD] = useState<Payload | null>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const onOpen = (p: Payload) => {
      setD(p);
      setPage(0);
    };
    EventBus.on("dialogue:open", onOpen);
    return () => {
      EventBus.off("dialogue:open", onOpen);
    };
  }, []);

  const advance = useCallback(() => {
    if (!d) return;
    if (page < d.pages.length - 1) {
      setPage((p) => p + 1);
    } else {
      setD(null);
      EventBus.emit("dialogue:close");
    }
  }, [d, page]);

  // While a dialogue is open, E / Space / Enter advance it rather than reaching
  // the game. Phaser listens on window, so this handler runs in capture phase.
  useEffect(() => {
    if (!d) return;
    const onKey = (e: KeyboardEvent) => {
      if (["KeyE", "Space", "Enter", "Escape"].includes(e.code)) {
        e.preventDefault();
        // stopImmediatePropagation, not stopPropagation: Phaser listens on
        // window too, and plain stopPropagation still lets same-target
        // listeners run — which would feed this keystroke back into the game.
        e.stopImmediatePropagation();
        if (e.code === "Escape") {
          setD(null);
          EventBus.emit("dialogue:close");
        } else {
          advance();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [d, advance]);

  if (!d) return null;
  const last = page === d.pages.length - 1;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center p-3 sm:p-5">
      <div
        className="pointer-events-auto w-full max-w-2xl cursor-pointer select-none"
        onClick={advance}
      >
        <div className="relative flex gap-3 border-[3px] border-[#4d2b32] bg-[#e7d5b3] p-3 shadow-[4px_4px_0_rgba(9,10,20,.5)] sm:gap-4 sm:p-4">
          <img
            src={`${ASSET_BASE}/day/${d.portrait}.png`}
            alt=""
            width={64}
            height={64}
            className="h-16 w-16 shrink-0 border-2 border-[#4d2b32] sm:h-20 sm:w-20"
            style={{ imageRendering: "pixelated" }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#752438] sm:text-xs">
                {d.speaker}
              </span>
              <span className="truncate font-mono text-[10px] text-[#7a4841] sm:text-[11px]">
                {d.role}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[12px] leading-relaxed text-[#341c27] sm:text-[13px]">
              {d.pages[page]}
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-mono text-[10px] text-[#ad7757]">
                {page + 1} / {d.pages.length}
              </span>
              <span className="animate-pulse font-mono text-[11px] text-[#752438]">
                {last ? "close ▾" : "next ▾"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
