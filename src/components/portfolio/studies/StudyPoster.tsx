import { useId } from "react";
import {
  HAND_EDGES, HAND_TIPS, NETWORK_NODES, NETWORK_ROUTES,
  handPoints, posterProjector, routePoint, signalPoint,
  type Point3, type StudyKind, type StudyOptions,
} from "./model";

export function StudyPoster({ kind, options }: { kind: StudyKind; options: StudyOptions }) {
  const id = useId().replace(/:/g, "");
  const silver = `url(#${id}-silver)`;
  const project = posterProjector(kind, options.yaw, options.pitch);
  const path = (points: readonly Point3[]) => points.map((point, index) => {
    const [x, y] = project(point);
    return `${index ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(" ");
  const ring = (center: Point3, radius: number) => path(Array.from({ length: 65 }, (_, index) => {
    const angle = index / 64 * Math.PI * 2;
    return [center[0] + Math.cos(angle) * radius, center[1] + Math.sin(angle) * radius, center[2]] as Point3;
  }));
  const hand = kind === "gesture" ? handPoints(options.selection) : [];

  return (
    <svg viewBox="0 0 600 360" fill="none" aria-hidden="true" data-testid={`${kind}-poster`}>
      <defs>
        <linearGradient id={`${id}-silver`} x1="0" y1="0" x2="0.8" y2="1">
          <stop stopColor="#fbfcf7" />
          <stop offset=".28" stopColor="#8c999f" />
          <stop offset=".48" stopColor="#e7ebea" />
          <stop offset=".7" stopColor="#75838b" />
          <stop offset="1" stopColor="#d3dadd" />
        </linearGradient>
        <radialGradient id={`${id}-joint`} cx=".3" cy=".25">
          <stop stopColor="#fff" />
          <stop offset=".5" stopColor="#d1d8d8" />
          <stop offset="1" stopColor="#73818a" />
        </radialGradient>
      </defs>
      {kind === "network" && (
        <>
          {NETWORK_ROUTES.map((route, routeIndex) => (
            <g key={routeIndex}>
              {Array.from({ length: 13 }, (_, strand) => (
                <path key={strand} d={path(Array.from({ length: 49 }, (_, sample) => routePoint(routeIndex, sample / 48, (strand - 6) * 0.025)))} stroke={silver} strokeWidth="1.1" />
              ))}
              <path d={path(Array.from({ length: 49 }, (_, sample) => routePoint(routeIndex, sample / 48)))} stroke={route.kind === options.selection ? "#2d4bff" : "#687b88"} strokeWidth={route.kind === options.selection ? 2.5 : 0.8} />
              {route.kind === options.selection && [0.24, 0.65].map((t) => {
                const [cx, cy] = project(routePoint(routeIndex, t));
                return <circle key={t} cx={cx} cy={cy} r="3.2" fill="#2d4bff" stroke="#ecf0ef" />;
              })}
            </g>
          ))}
          {NETWORK_NODES.map((point, index) => {
            const [cx, cy, , scale] = project(point);
            const radius = index === 1 ? 0.49 : 0.26;
            return (
              <g key={index}>
                <circle cx={cx} cy={cy} r={radius * scale} fill="#d8dfdf" stroke="#8d9ca2" />
                {Array.from({ length: index === 1 ? 8 : 4 }, (_, ringIndex) => (
                  <path key={ringIndex} d={ring(point, radius + ringIndex * 0.025)} stroke={silver} strokeWidth="2.2" />
                ))}
                <circle cx={cx} cy={cy} r={radius * scale * 0.48} fill={index === 1 ? "#2d4bff" : `url(#${id}-joint)`} />
                {index === 1 && options.selection === 2 && <path d={ring(point, 0.78)} stroke="#2d4bff" strokeWidth="2" />}
              </g>
            );
          })}
        </>
      )}
      {kind === "systems" && [0, 1, 2].sort((a, b) => project([0, a - 1, 0])[2] - project([0, b - 1, 0])[2]).map((layer) => {
        const y = (layer - 1) * (0.18 + options.selection * 0.87);
        const board: Point3[] = [[-1.85, y, -1.4], [1.85, y, -1.4], [1.85, y, 1.4], [-1.85, y, 1.4]];
        const chip: Point3[] = [[-0.5, y + 0.14, -0.5], [0.5, y + 0.14, -0.5], [0.5, y + 0.14, 0.5], [-0.5, y + 0.14, 0.5]];
        return (
          <g key={layer}>
            <path d={`${path(board)}Z`} fill={silver} stroke="#84939c" strokeWidth="2" strokeLinejoin="round" />
            {Array.from({ length: 11 }, (_, index) => {
              const x = -1.65 + index * 0.33;
              return <path key={index} d={path([[x, y + 0.02, -1.23], [x, y + 0.02, 1.23]])} stroke="#7f919b" strokeWidth=".65" opacity=".5" />;
            })}
            {Array.from({ length: 7 }, (_, index) => {
              const z = -1.05 + index * 0.35;
              return <path key={index} d={path([[-1.65, y + 0.02, z], [1.65, y + 0.02, z]])} stroke="#edf1ef" strokeWidth=".8" />;
            })}
            <path d={`${path(chip)}Z`} fill={layer === 2 ? "#2d4bff" : "#8499ae"} stroke="#d6e0ee" strokeWidth="1.5" />
            {[-1, 1].map((side) => <path key={side} d={path([[side * 0.65, y + 0.04, 0], [side * 1.45, y + 0.04, 0], [side * 1.45, y + 0.04, 0.85]])} stroke={layer === 1 ? "#2d4bff" : "#b2c0cb"} strokeWidth="2" />)}
          </g>
        );
      })}
      {kind === "signal" && (
        <>
          {Array.from({ length: 32 }, (_, row) => (
            <path key={row} d={path(Array.from({ length: 97 }, (_, column) => signalPoint(column / 96, row / 31)))} stroke={silver} strokeWidth="1.4" />
          ))}
          <path d={path(Array.from({ length: 97 }, (_, column) => signalPoint(column / 96, 0.5)))} stroke="#2d4bff" strokeWidth="2.5" />
          <path d={path(Array.from({ length: 33 }, (_, row) => signalPoint(options.inspection, row / 32)))} stroke="#2d4bff" strokeWidth="1.6" />
          {(() => {
            const [cx, cy] = project(signalPoint(options.inspection, 0.5));
            return <circle cx={cx} cy={cy} r="5" fill="#2d4bff" stroke="#f0f3f0" strokeWidth="2" />;
          })()}
        </>
      )}
      {kind === "gesture" && (
        <>
          {HAND_EDGES.map(([from, to]) => (
            <g key={`${from}-${to}`}>
              <path d={path([hand[from], hand[to]])} stroke="#7a8c95" strokeWidth="4.5" strokeLinecap="round" />
              <path d={path([hand[from], hand[to]])} stroke={silver} strokeWidth="2.7" strokeLinecap="round" />
            </g>
          ))}
          {hand.map((point, index) => {
            const [cx, cy] = project(point);
            const tip = HAND_TIPS.some((value) => value === index);
            return <circle key={index} cx={cx} cy={cy} r={tip ? 5 : 4.2} fill={tip ? "#2d4bff" : `url(#${id}-joint)`} stroke={tip ? "#e5eaff" : "#71828a"} strokeWidth=".8" />;
          })}
        </>
      )}
    </svg>
  );
}
