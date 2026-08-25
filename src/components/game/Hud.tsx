"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { EventBus } from "@/game/EventBus";

type Hud = { map: string; state: "day" | "night"; interior: boolean };

export function Hud() {
  const [hud, setHud] = useState<Hud>({ map: "…", state: "day", interior: false });

  useEffect(() => {
    const onHud = (h: Hud) => setHud(h);
    EventBus.on("hud", onHud);
    return () => {
      EventBus.off("hud", onHud);
    };
  }, []);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-3 font-mono text-[11px] sm:p-4">
      <div className="pointer-events-auto flex items-center gap-2 border-2 border-[#394a50] bg-[#10141f]/85 px-3 py-2 text-[#c7cfcc] backdrop-blur">
        <span className="text-[#c65197]">◆</span>
        <span>{hud.map}</span>
        <span className="text-[#577277]">·</span>
        <span className="text-[#819796]">{hud.interior ? "indoors" : hud.state}</span>
      </div>

      <div className="pointer-events-auto flex items-center gap-2">
        {!hud.interior && (
          <button
            onClick={() => EventBus.emit("world:toggle-lighting")}
            className="border-2 border-[#394a50] bg-[#10141f]/85 px-3 py-2 text-[#c7cfcc] backdrop-blur transition-colors hover:border-[#c65197] hover:text-[#c65197]"
          >
            {hud.state === "day" ? "☾ night" : "☀ day"}
          </button>
        )}
        <Link
          href="/"
          className="border-2 border-[#394a50] bg-[#10141f]/85 px-3 py-2 text-[#c7cfcc] backdrop-blur transition-colors hover:border-[#c65197] hover:text-[#c65197]"
        >
          ← résumé
        </Link>
      </div>
    </div>
  );
}

export function Controls() {
  return (
    <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 gap-4 font-mono text-[10px] text-[#577277] lg:flex">
      <span>
        <b className="text-[#819796]">WASD</b> move
      </span>
      <span>
        <b className="text-[#819796]">E</b> talk
      </span>
      <span>
        <b className="text-[#819796]">N</b> time of day
      </span>
      <span>
        <b className="text-[#819796]">magenta doors</b> open
      </span>
    </div>
  );
}
