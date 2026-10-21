export type StudyKind = "network" | "systems" | "signal" | "gesture";
export type Point3 = readonly [number, number, number];

export type StudyOptions = {
  selection: number;
  inspection: number;
  yaw: number;
  pitch: number;
  motion: boolean;
};

export const STUDIES: Record<StudyKind, {
  title: string;
  name: string;
  number: string;
  choices: string[];
  captions: string[];
  note: string;
  selection: number;
  angles: readonly [number, number];
  frame: readonly [number, number];
  bounds: Point3;
}> = {
  network: {
    title: "Series / Agentic systems",
    name: "Series routing",
    number: "01",
    choices: ["Gateway", "Handoffs", "Security"],
    captions: ["A gateway routes incoming requests.", "Agents exchange work and context.", "Protected boundaries around the system."],
    note: "Conceptual architecture",
    selection: 0,
    angles: [-0.16, 0.24],
    frame: [7.4, 4.6],
    bounds: [3.25, 1.85, 1.1],
  },
  systems: {
    title: "Apple / Core OS",
    name: "Core OS layers",
    number: "02",
    choices: ["Assembled", "Exploded"],
    captions: ["A shared foundation, working together.", "Explore the layers beneath the interface."],
    note: "iOS · macOS · watchOS · tvOS",
    selection: 1,
    angles: [-0.52, 0.72],
    frame: [6, 4.9],
    bounds: [2.1, 1.65, 1.7],
  },
  signal: {
    title: "S&P 500 / Machine learning",
    name: "Signal exploration",
    number: "03",
    choices: [],
    captions: ["Explore how a signal changes over time."],
    note: "Illustrative data · not market results",
    selection: 0,
    angles: [-0.28, 0.47],
    frame: [7, 4.2],
    bounds: [3, 1.4, 1.7],
  },
  gesture: {
    title: "Solfège / Computer vision",
    name: "Hand landmarks",
    number: "04",
    choices: ["Open", "Point", "Pinch"],
    captions: ["21 landmarks describe an open hand.", "Joint positions change with the pose.", "The fingertips meet in a pinch."],
    note: "Example poses · not live inference",
    selection: 0,
    angles: [-0.18, 0.1],
    frame: [4.7, 4.8],
    bounds: [1.9, 1.9, 1.65],
  },
};

export function initialStudyOptions(kind: StudyKind): StudyOptions {
  return { selection: STUDIES[kind].selection, inspection: 0.58, yaw: 0, pitch: 0, motion: false };
}

export function clamp(value: number, min = 0, max = 1) {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

export function rotatePoint([x, y, z]: Point3, yaw: number, pitch: number): Point3 {
  const horizontal = x * Math.cos(yaw) + z * Math.sin(yaw);
  const depth = z * Math.cos(yaw) - x * Math.sin(yaw);
  return [horizontal, y * Math.cos(pitch) - depth * Math.sin(pitch), y * Math.sin(pitch) + depth * Math.cos(pitch)];
}

export function studyView(kind: StudyKind, yaw: number, pitch: number, aspect: number) {
  const study = STUDIES[kind];
  const height = Math.max(study.frame[1], study.frame[0] / Math.max(0.1, aspect));
  const width = height * aspect;
  let extentX = 0;
  let extentY = 0;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const point = rotatePoint(
      [study.bounds[0] * x, study.bounds[1] * y, study.bounds[2] * z],
      yaw + study.angles[0], pitch + study.angles[1],
    );
    extentX = Math.max(extentX, Math.abs(point[0]));
    extentY = Math.max(extentY, Math.abs(point[1]));
  }
  return { width, height, scale: Math.min(1, width * 0.43 / extentX, height * 0.43 / extentY) };
}

export function posterProjector(kind: StudyKind, yaw: number, pitch: number) {
  const view = studyView(kind, yaw, pitch, 600 / 360);
  const scale = 360 / view.height * view.scale;
  const angles = STUDIES[kind].angles;
  return (point: Point3) => {
    const [x, y, z] = rotatePoint(point, yaw + angles[0], pitch + angles[1]);
    // Round serialized SVG coordinates so server and browser trig precision agrees.
    return [Number((300 + x * scale).toFixed(2)), Number((180 - y * scale).toFixed(2)), z, Number(scale.toFixed(5))] as const;
  };
}

export const NETWORK_NODES: readonly Point3[] = [
  [-2.65, 0, 0], [0, 0, 0], [2.25, 1.25, -0.4], [2.65, 0, 0.3], [2.25, -1.25, 0.3],
];

export const NETWORK_ROUTES: { kind: number; points: readonly [Point3, Point3, Point3, Point3] }[] = [
  { kind: 0, points: [NETWORK_NODES[0], [-1.8, -0.75, 0.55], [-0.9, -0.7, 0.7], NETWORK_NODES[1]] },
  { kind: 1, points: [NETWORK_NODES[1], [0.7, 1.45, 0.6], [1.5, 1.6, -0.4], NETWORK_NODES[2]] },
  { kind: 1, points: [NETWORK_NODES[1], [0.9, 0.35, -0.7], [1.7, 0.35, -0.3], NETWORK_NODES[3]] },
  { kind: 1, points: [NETWORK_NODES[1], [0.7, -1.45, -0.3], [1.6, -1.55, 0.55], NETWORK_NODES[4]] },
  { kind: 2, points: [NETWORK_NODES[4], [3.05, -0.75, 0.75], [3.05, 0.75, 0.5], NETWORK_NODES[2]] },
];

export function routePoint(route: number, t: number, strand = 0): Point3 {
  const points = NETWORK_ROUTES[route].points;
  const u = 1 - t;
  const weights = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  const offset = strand * Math.sin(Math.PI * t);
  return [
    points.reduce((sum, point, index) => sum + point[0] * weights[index], 0),
    points.reduce((sum, point, index) => sum + point[1] * weights[index], 0) + offset,
    points.reduce((sum, point, index) => sum + point[2] * weights[index], 0) + offset * 0.45,
  ];
}

export function signalPoint(u: number, v: number, time = 0): Point3 {
  return [
    (u - 0.5) * 5.6,
    Math.sin(u * 10 + v * 3.3 + time * 0.2) * 0.38 +
      Math.sin(u * 23 - v * 4 + time * 0.32) * 0.15 + u * 0.5 - 0.3,
    (v - 0.5) * 2.8,
  ];
}

export const HAND_EDGES: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];
export const HAND_TIPS = [4, 8, 12, 16, 20] as const;

function handPose(pose: number): Point3[] {
  const points: Point3[] = [[0, -1.5, 0], [-0.42, -0.98, 0.05], [-0.88, -0.7, 0.08], [-1.2, -0.32, 0.06], [-1.42, 0.05, 0.05]];
  const bases: Point3[] = [[-0.54, -0.27, 0], [-0.14, -0.06, -0.015], [0.3, -0.16, 0], [0.7, -0.42, 0.03]];
  const lengths = [[0.64, 0.44, 0.38], [0.7, 0.48, 0.42], [0.64, 0.44, 0.38], [0.54, 0.36, 0.33]];
  const spread = [-0.17, -0.03, 0.1, 0.24];
  bases.forEach((base, finger) => {
    points.push(base);
    let previous = base;
    const curl = pose === 1 ? (finger === 0 ? 0 : 1.45) : pose === 2 ? (finger === 0 ? 0.96 : 0.24) : 0;
    lengths[finger].forEach((length, joint) => {
      const bend = curl * (0.5 + joint * 0.65);
      const point: Point3 = [
        previous[0] + Math.sin(spread[finger]) * length,
        previous[1] + Math.cos(spread[finger]) * Math.cos(bend) * length,
        previous[2] + Math.sin(bend) * length,
      ];
      points.push(point);
      previous = point;
    });
  });
  if (pose === 2) {
    const tip = points[8];
    points[2] = [-0.92, -0.64, 0.42];
    points[3] = [-1.05, -0.17, 0.9];
    points[4] = [tip[0] - 0.055, tip[1], tip[2] - 0.02];
  }
  return points;
}

const HAND_POSES = [handPose(0), handPose(1), handPose(2)];

export function handPoints(selection: number): Point3[] {
  const value = clamp(selection, 0, 2);
  const first = Math.floor(value);
  const second = Math.min(2, first + 1);
  const blend = value - first;
  return HAND_POSES[first].map((point, index) => [
    point[0] + (HAND_POSES[second][index][0] - point[0]) * blend,
    point[1] + (HAND_POSES[second][index][1] - point[1]) * blend,
    point[2] + (HAND_POSES[second][index][2] - point[2]) * blend,
  ]);
}
