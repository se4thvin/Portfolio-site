export const EVOLUTION_SECONDS = 24;

export function shapeAtTime(elapsed: number, initialShape = 0.5) {
  const initial = Number.isFinite(initialShape)
    ? Math.max(0, Math.min(1, initialShape))
    : 0.5;
  const time = Number.isFinite(elapsed) ? elapsed : 0;
  const phase = Math.asin(initial * 2 - 1);
  return 0.5 + 0.5 * Math.sin((time / EVOLUTION_SECONDS) * Math.PI * 2 + phase);
}
