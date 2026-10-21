export type FilamentSpacing = [number, number, number];

export const SCULPTURE_FRAME = { width: 10, height: 7.4 } as const;
export const RIBBON_HALF_LENGTH = 4.25;

type Profile = {
  height: [number, number, number, number];
  depth: [number, number, number, number];
  twist: [number, number, number, number];
  width: [number, number, number];
};

// P(u,v) = C(u) + v W(u) R(u): each v is a separate horizontal curve.
const PROFILES: Profile[] = [
  {
    height: [0.22, 0.88, 0.055, 1.75],
    depth: [0.24, 0.7, 0.08, 1.3],
    twist: [0.25, 0.38, 0.75, 0.025],
    width: [0.94, 0.13, 1],
  },
  {
    height: [0.34, 0.94, -0.17, 1.5],
    depth: [0.35, 1, 0.16, 1.7],
    twist: [0.18, 1.2, 0.86, 0.18],
    width: [1.2, 0.2, 0.92],
  },
  {
    height: [0.38, 1.4, 0.14, 2.5],
    depth: [0.33, 1.2, 0.18, 2.3],
    twist: [-0.12, 1.13, 1.2, 0.47],
    width: [1.18, 0.17, 1.65],
  },
];

export function normalizeSpacing(
  spacing: FilamentSpacing = [0, 0, 0],
): FilamentSpacing {
  return spacing.map((value) =>
    Number.isFinite(value) ? Math.max(-0.65, Math.min(0.65, value)) : 0,
  ) as FilamentSpacing;
}

export function spacingWeights(u: number): FilamentSpacing {
  const position = Math.max(0, Math.min(1, u)) * 2;
  const right = position > 1;
  const t = right ? position - 1 : position;
  const blend = t * t * (3 - 2 * t);
  return right ? [0, 1 - blend, blend] : [1 - blend, blend, 0];
}

export function profileAt(shape: number) {
  const value = Number.isFinite(shape)
    ? Math.max(0, Math.min(1, shape))
    : 0.5;
  const lower = value <= 0.5 ? 0 : 1;
  const position = value <= 0.5 ? value * 2 : (value - 0.5) * 2;
  const blend = position * position * (3 - 2 * position);
  const a = PROFILES[lower];
  const b = PROFILES[lower + 1];
  return {
    height: a.height.map((v, i) => v + (b.height[i] - v) * blend),
    depth: a.depth.map((v, i) => v + (b.depth[i] - v) * blend),
    twist: a.twist.map((v, i) => v + (b.twist[i] - v) * blend),
    width: a.width.map((v, i) => v + (b.width[i] - v) * blend),
  };
}

export function sampleSurface(
  u: number,
  v: number,
  shape: number,
  spacing: FilamentSpacing = [0, 0, 0],
): [number, number, number] {
  const { height: h, depth: d, twist: a, width: w } = profileAt(shape);
  const t = u * 2 - 1;
  const weights = spacingWeights(u);
  const spread = normalizeSpacing(spacing);
  const local =
    weights[0] * spread[0] +
    weights[1] * spread[1] +
    weights[2] * spread[2];
  const width =
    (w[0] + w[1] * Math.cos(Math.PI * w[2] * t)) *
    Math.exp(local * 0.8);
  const angle =
    a[0] +
    a[1] * Math.sin(Math.PI * a[2] * t) +
    a[3] * Math.sin(Math.PI * 2.15 * t);
  return [
    RIBBON_HALF_LENGTH * t,
    h[0] * Math.sin(Math.PI * h[1] * t) +
      h[2] * Math.cos(Math.PI * h[3] * t) +
      v * width * Math.cos(angle),
    d[0] * Math.cos(Math.PI * d[1] * t) +
      d[2] * Math.sin(Math.PI * d[3] * t) +
      v * width * Math.sin(angle),
  ];
}
