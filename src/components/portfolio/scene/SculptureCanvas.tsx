"use client";

import { useEffect, useRef } from "react";
import { mountSculpture } from "./studio";
import type { Orientation } from "./orientation";

export type SculptureCanvasProps = {
  shape: number;
  motion: boolean;
  quality: "low" | "high";
  spacing?: [number, number, number];
  rotation?: Orientation;
  onRotationChange?: (next: Orientation) => void;
  onReady?: () => void;
  onError?: () => void;
};

export default function SculptureCanvas({
  shape,
  motion,
  quality,
  spacing,
  rotation,
  onRotationChange,
  onReady,
  onError,
}: SculptureCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ReturnType<typeof mountSculpture> | null>(null);
  const initialOptions = useRef({ shape, motion, quality, spacing, rotation });
  const callbacks = useRef({ onReady, onError, onRotationChange });

  useEffect(() => {
    callbacks.current = { onReady, onError, onRotationChange };
  }, [onReady, onError, onRotationChange]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = mountSculpture(host, initialOptions.current, {
      onReady: () => callbacks.current.onReady?.(),
      onError: () => callbacks.current.onError?.(),
      onRotationChange: (next) => callbacks.current.onRotationChange?.(next),
    });
    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.update({ shape, motion, quality, spacing, rotation });
  }, [shape, motion, quality, spacing, rotation]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      style={{ width: "100%", height: "100%", position: "relative" }}
    />
  );
}
