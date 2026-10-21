"use client";

import { motion, useMotionValue, useSpring } from "framer-motion";
import type { ReactNode } from "react";
import { useMediaQuery } from "./useMediaQuery";

export function TactileLink({ href, className, children }: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  const finePointer = useMediaQuery("(hover: hover) and (pointer: fine)", false);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 450, damping: 30, mass: 0.5 });
  const springY = useSpring(y, { stiffness: 450, damping: 30, mass: 0.5 });
  const reset = () => { x.set(0); y.set(0); };

  return (
    <motion.a
      href={href}
      className={className}
      data-tactile-link=""
      style={{ x: reducedMotion ? 0 : springX, y: reducedMotion ? 0 : springY }}
      whileTap={reducedMotion ? undefined : { scale: 0.985 }}
      onPointerMove={(event) => {
        if (reducedMotion || !finePointer || event.pointerType !== "mouse") return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        x.set(Math.max(-4, Math.min(4, ((event.clientX - bounds.left) / bounds.width - 0.5) * 8)));
        y.set(Math.max(-4, Math.min(4, ((event.clientY - bounds.top) / bounds.height - 0.5) * 8)));
      }}
      onPointerLeave={reset}
      onPointerCancel={reset}
      onBlur={reset}
    >
      {children}
    </motion.a>
  );
}
