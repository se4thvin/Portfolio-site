import { sampleSurface, SCULPTURE_FRAME, type FilamentSpacing } from "./surface";

export type Orientation = [number, number, number, number];
type Point = [number, number, number];

export function normalizeOrientation(value: Orientation): Orientation {
  const length = Math.hypot(...value);
  if (!Number.isFinite(length) || length < 0.0001) return [0, 0, 0, 1];
  return value.map((component) => component / length) as Orientation;
}

export function rotateOrientation(
  current: Orientation,
  horizontal: number,
  vertical: number,
  roll = 0,
): Orientation {
  const c1 = Math.cos(vertical / 2), s1 = Math.sin(vertical / 2);
  const c2 = Math.cos(horizontal / 2), s2 = Math.sin(horizontal / 2);
  const c3 = Math.cos(roll / 2), s3 = Math.sin(roll / 2);
  const x = s1 * c2 * c3 + c1 * s2 * s3;
  const y = c1 * s2 * c3 - s1 * c2 * s3;
  const z = c1 * c2 * s3 + s1 * s2 * c3;
  const w = c1 * c2 * c3 - s1 * s2 * s3;
  const [qx, qy, qz, qw] = current;
  return normalizeOrientation([
    x * qw + w * qx + y * qz - z * qy,
    y * qw + w * qy + z * qx - x * qz,
    z * qw + w * qz + x * qy - y * qx,
    w * qw - x * qx - y * qy - z * qz,
  ]);
}

export const DEFAULT_ORIENTATION = rotateOrientation([0, 0, 0, 1], -0.34, 0.24, -0.28);
const pitch = Math.atan2(0.57, 9);
const cameraCos = Math.cos(pitch);
const cameraSin = Math.sin(pitch);

export function projectPoint([x, y, z]: Point, [qx, qy, qz, qw]: Orientation): Point {
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  const px = x + qw * tx + qy * tz - qz * ty;
  const py = y + qw * ty + qz * tx - qx * tz;
  const pz = z + qw * tz + qx * ty - qy * tx;
  return [px, py * cameraCos - pz * cameraSin, py * cameraSin + pz * cameraCos];
}

export function surfaceEnvelope(shape: number, spacing: FilamentSpacing): Point[] {
  return Array.from({ length: 65 }, (_, i) =>
    [-1, 1].map((v) => sampleSurface(i / 64, v, shape, spacing)),
  ).flat();
}

export function fitOrientation(envelope: Point[], rotation: Orientation) {
  let extentX = 0.01;
  let extentY = 0.01;
  for (const point of envelope) {
    const [x, y] = projectPoint(point, rotation);
    extentX = Math.max(extentX, Math.abs(x));
    extentY = Math.max(extentY, Math.abs(y));
  }
  // Keep 6% horizontal and 11% vertical clearance, including during rotation.
  // The longer ribbon can use more of the frame without scaling up its width.
  return Math.min(
    1,
    SCULPTURE_FRAME.width * 0.44 / (extentX + 0.02),
    SCULPTURE_FRAME.height * 0.39 / (extentY + 0.02),
  );
}
