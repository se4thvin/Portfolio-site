export type AngularVelocity = [number, number];

export const RIBBON_INERTIA = {
  damping: 3.6,
  maxSpeed: 2.4,
  stopSpeed: 0.012,
} as const;

export function limitVelocity(velocity: AngularVelocity): AngularVelocity {
  if (!velocity.every(Number.isFinite)) return [0, 0];
  const speed = Math.hypot(...velocity);
  const scale = speed > RIBBON_INERTIA.maxSpeed ? RIBBON_INERTIA.maxSpeed / speed : 1;
  return [velocity[0] * scale, velocity[1] * scale];
}

export function advanceInertia(velocity: AngularVelocity, seconds: number) {
  const limited = limitVelocity(velocity);
  const speed = Math.hypot(...limited);
  if (speed <= RIBBON_INERTIA.stopSpeed) {
    return { angle: [0, 0] as AngularVelocity, velocity: [0, 0] as AngularVelocity };
  }
  const elapsed = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const remaining = Math.log(speed / RIBBON_INERTIA.stopSpeed) / RIBBON_INERTIA.damping;
  const duration = Math.min(elapsed, remaining);
  const decay = Math.exp(-RIBBON_INERTIA.damping * duration);
  // Integrate v(t) = v0 * exp(-damping * t), rather than damping per frame.
  const distance = (1 - decay) / RIBBON_INERTIA.damping;
  return {
    angle: [limited[0] * distance, limited[1] * distance] as AngularVelocity,
    velocity: elapsed >= remaining
      ? [0, 0] as AngularVelocity
      : [limited[0] * decay, limited[1] * decay] as AngularVelocity,
  };
}
