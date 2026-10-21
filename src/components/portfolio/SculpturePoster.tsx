import { memo, useId, useMemo } from "react";
import { FILAMENT_DENSITY } from "./scene/density";
import { sampleSurface, SCULPTURE_FRAME, type FilamentSpacing } from "./scene/surface";
import { DEFAULT_ORIENTATION, fitOrientation, projectPoint, surfaceEnvelope, type Orientation } from "./scene/orientation";

const EVEN_SPACING: FilamentSpacing = [0, 0, 0];
const PANELS = 32;
const LANES = 8;
const BUNDLES = FILAMENT_DENSITY.low.bundles;
const POSTER_PIXEL_SCALE = 0.3;


/**
 * Subpixel filaments converge to a filled silver surface, not sparse wires.
 * Small depth-ordered patches keep folded layers opaque without WebGL.
 */
export const SculpturePoster = memo(function SculpturePoster({
  shape = 0.5,
  spacing = EVEN_SPACING,
  rotation = DEFAULT_ORIENTATION,
}: {
  shape?: number;
  spacing?: FilamentSpacing;
  rotation?: Orientation;
}) {
  const gradientId = useId();
  const patches = useMemo(() => {
    const scale = fitOrientation(surfaceEnvelope(shape, spacing), rotation);
    // The surface is linear across its width, so two samples describe each row.
    const rows = Array.from({ length: PANELS * 2 + 1 }, (_, step) =>
      [-1, 1].map((v) => projectPoint(sampleSurface(step / (PANELS * 2), v, shape, spacing), rotation))
    );
    const point = (step: number, lane: number) => {
      const [left, right] = rows[step];
      return left.map((value, index) => value + (right[index] - value) * lane);
    };
    const coordinates = (step: number, lane: number) => {
      const [px, py] = point(step, lane);
      return `${(SCULPTURE_FRAME.width * 50 + px * scale * 100).toFixed(2)},${(SCULPTURE_FRAME.height * 50 - py * scale * 100).toFixed(2)}`;
    };
    return Array.from({ length: PANELS * LANES }, (_, index) => {
      const panel = Math.floor(index / LANES);
      const lane = index % LANES;
      const lower = lane / LANES;
      const upper = (lane + 1) / LANES;
      const steps = [panel * 2, panel * 2 + 1, panel * 2 + 2];
      const line = (v: number) => steps.map((step) => coordinates(step, v));
      const band = (from: number, to: number) =>
        `M${line(from).join(" L")} L${line(to).reverse().join(" L")} Z`;
      const strands = Array.from({ length: BUNDLES / LANES }, (_, strand) =>
        `M${line(lower + (strand + 0.5) / BUNDLES).join(" L")}`
      ).join(" ");
      const cobaltFrom = Math.max(lower, 0.69);
      const cobaltTo = Math.min(upper, 0.715);
      const centerLane = (lower + upper) / 2;
      // Resolve separated strokes at phone scale; fade crowded folds
      // before the gaps become too narrow to avoid moire patterns.
      const projectedWidth = Math.min(...steps.map((step) => {
        const start = point(Math.max(0, step - 1), centerLane);
        const end = point(Math.min(PANELS * 2, step + 1), centerLane);
        const [left, right] = rows[step];
        const dx = end[0] - start[0];
        const dy = end[1] - start[1];
        return Math.abs(dx * (right[1] - left[1]) - dy * (right[0] - left[0]))
          / Math.max(0.00001, Math.hypot(dx, dy));
      }));
      const pixelSpacing = projectedWidth * scale * 100 * POSTER_PIXEL_SCALE / BUNDLES;
      const visibility = Math.max(0, Math.min(1, (pixelSpacing - 1.5) / 1.5));
      return {
        index,
        fill: band(lower, upper),
        strands,
        cobalt: cobaltFrom < cobaltTo ? band(cobaltFrom, cobaltTo) : null,
        strandOpacity: Number((0.22 * visibility * visibility * (3 - 2 * visibility)).toFixed(4)),
        // Rounded depth and a stable tie-breaker keep SSR and hydration identical.
        depth: Number(point(steps[1], (lower + upper) / 2)[2].toFixed(6)),
      };
    }).sort((a, b) => a.depth - b.depth || a.index - b.index);
  }, [shape, spacing, rotation]);

  return (
    <svg
      viewBox={`0 0 ${SCULPTURE_FRAME.width * 100} ${SCULPTURE_FRAME.height * 100}`}
      fill="none"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", width: "100%", height: "100%" }}
    >
      <defs>
        <linearGradient id={gradientId} x1="180" y1="200" x2="820" y2="490" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c1c9ce" />
          <stop offset=".22" stopColor="#f2f4f5" />
          <stop offset=".41" stopColor="#89969d" />
          <stop offset=".58" stopColor="#e9edef" />
          <stop offset=".78" stopColor="#a2adb3" />
          <stop offset="1" stopColor="#dce1e4" />
        </linearGradient>
      </defs>
      {patches.map(({ fill, strands, cobalt, strandOpacity, index }) => (
        <g
          key={index}
          data-ribbon-patch=""
        >
          <path d={fill} fill={`url(#${gradientId})`} stroke={`url(#${gradientId})`} strokeWidth={0.3} strokeLinejoin="round" />
          {strandOpacity > 0 && <path d={strands} stroke="#56646e" strokeWidth={0.55} vectorEffect="non-scaling-stroke" opacity={strandOpacity} />}
          {cobalt && <path d={cobalt} fill="#3656ff" opacity={0.8} />}
        </g>
      ))}
    </svg>
  );
});
