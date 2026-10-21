import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { clamp, type Point3 } from "./model";
import { studyMaterials, type StudyModel, type StudyResources } from "./resources";

type Part = { position: Point3; size: Point3; turn?: number };
type TracePoint = readonly [number, number];

function boardGeometry(width: number, depth: number, thickness: number, bevel: number) {
  const x = width / 2 - bevel;
  const z = depth / 2 - bevel;
  const radius = 0.18;
  const outline = new THREE.Shape();
  outline.moveTo(-x + radius, -z);
  outline.lineTo(x - radius, -z);
  outline.quadraticCurveTo(x, -z, x, -z + radius);
  outline.lineTo(x, z - radius);
  outline.quadraticCurveTo(x, z, x - radius, z);
  outline.lineTo(-x + radius, z);
  outline.quadraticCurveTo(-x, z, -x, z - radius);
  outline.lineTo(-x, -z + radius);
  outline.quadraticCurveTo(-x, -z, -x + radius, -z);
  const body = thickness - bevel * 2;
  return new THREE.ExtrudeGeometry(outline, {
    depth: body,
    steps: 1,
    curveSegments: 10,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: bevel,
    bevelThickness: bevel,
  }).rotateX(-Math.PI / 2).translate(0, -body / 2, 0);
}

export function createSystemsStudy(resources: StudyResources): StudyModel {
  const group = new THREE.Group();
  group.name = "Core systems layered assembly";
  const materials = studyMaterials(resources);
  const plateGeometry = resources.track(boardGeometry(3.7, 2.8, 0.112, 0.022));
  const inlayGeometry = resources.track(boardGeometry(3.49, 2.59, 0.012, 0.003));
  const backGeometry = resources.track(boardGeometry(3.43, 2.53, 0.008, 0.002));
  const blockGeometry = resources.track(new RoundedBoxGeometry(1, 1, 1, 2, 0.075));
  const lineGeometry = resources.track(new THREE.BoxGeometry(1, 1, 1));
  const discGeometry = resources.track(new THREE.CylinderGeometry(1, 1, 1, 12));
  const screwGeometry = resources.track(new THREE.TorusGeometry(0.046, 0.008, 8, 24).rotateX(Math.PI / 2));
  const transform = new THREE.Object3D();
  const layers: THREE.Group[] = [];
  const mounts: readonly TracePoint[] = [[-1.59, -1.1], [1.59, -1.1], [-1.59, 1.1], [1.59, 1.1]];

  function instances(
    parent: THREE.Group,
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.MeshStandardMaterial,
    parts: readonly Part[],
  ) {
    if (parts.length === 0) return;
    const mesh = resources.track(new THREE.InstancedMesh(geometry, material, parts.length));
    mesh.name = name;
    parts.forEach((part, index) => {
      transform.position.set(...part.position);
      transform.rotation.set(0, part.turn ?? 0, 0);
      transform.scale.set(...part.size);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    parent.add(mesh);
  }

  for (let layer = 0; layer < 3; layer++) {
    const board = new THREE.Group();
    board.name = ["Foundation board", "Services board", "Interface board"][layer];
    layers.push(board);
    group.add(board);
    const chassis = new THREE.Mesh(plateGeometry, materials.silver);
    chassis.name = "Beveled aluminium chassis";
    board.add(chassis);
    const inlay = new THREE.Mesh(inlayGeometry, layer === 0 ? materials.dark : materials.porcelain);
    inlay.name = "Inset circuit substrate";
    inlay.position.y = 0.061;
    board.add(inlay);
    const underside = new THREE.Mesh(backGeometry, materials.dark);
    underside.name = "Recessed underside";
    underside.position.y = -0.056;
    board.add(underside);

    const metal: Part[] = [];
    const ceramic: Part[] = [];
    const dark: Part[] = [];
    const blue: Part[] = [];
    const traces: Part[] = [];
    const vias: Part[] = [];
    const screwRings: Part[] = [];
    const coreX = -0.12;
    const traceMaterial = resources.track((layer === 0 ? materials.silver : materials.dark).clone());
    traceMaterial.color.lerp(inlay.material.color, 0.36);
    traceMaterial.roughness = 0.46;

    function trace(points: readonly TracePoint[], width = 0.008) {
      for (let point = 1; point < points.length; point++) {
        const [ax, az] = points[point - 1];
        const [bx, bz] = points[point];
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 0.001) continue;
        traces.push({
          position: [(ax + bx) / 2, 0.0685, (az + bz) / 2],
          size: [width, 0.0025, length],
          turn: Math.atan2(bx - ax, bz - az),
        });
      }
      const end = points[points.length - 1];
      vias.push({ position: [end[0], 0.069, end[1]], size: [0.015, 0.003, 0.015] });
    }

    // Shallow, fine inlays read as engraving rather than luminous circuit graphics.
    trace([
      [-1.56, -1.2], [1.47, -1.2], [1.65, -1.02], [1.65, 0.98],
      [1.46, 1.19], [-1.47, 1.19], [-1.65, 1.0], [-1.65, -1.02], [-1.56, -1.2],
    ], 0.011);
    for (const sign of [-1, 1]) {
      for (let lane = 0; lane < 9; lane++) {
        const startZ = (lane - 4) * 0.082;
        const endZ = (lane - 4) * 0.225;
        trace([
          [coreX + sign * 0.52, startZ],
          [coreX + sign * (0.69 + lane * 0.026), startZ],
          [coreX + sign * (0.86 + lane * 0.026), endZ],
          [sign * 1.49, endZ],
        ]);
      }
      for (let lane = 0; lane < 12; lane++) {
        const startX = coreX + (lane - 5.5) * 0.074;
        const endX = (lane - 5.5) * 0.216;
        trace([
          [startX, sign * 0.455],
          [startX, sign * (0.65 + lane * 0.009)],
          [endX, sign * (0.84 + lane * 0.009)],
          [endX, sign * 1.09],
        ]);
      }
    }

    // The package heights fit the 0.18 assembled spacing; only the top die rises above it.
    metal.push({ position: [coreX, 0.08, 0], size: [1.04, 0.024, 0.9] });
    dark.push({ position: [coreX, 0.096, 0], size: [0.91, 0.019, 0.77] });
    if (layer === 2) {
      metal.push({ position: [coreX, 0.115, 0], size: [0.88, 0.043, 0.74] });
      blue.push({ position: [coreX, 0.184, 0], size: [0.76, 0.12, 0.63] });
      for (const sign of [-1, 1]) {
        metal.push(
          { position: [coreX + sign * 0.415, 0.158, 0], size: [0.023, 0.062, 0.72] },
          { position: [coreX, 0.158, sign * 0.35], size: [0.85, 0.062, 0.023] },
        );
      }
      for (let mark = 0; mark < 3; mark++) {
        ceramic.push({
          position: [coreX - 0.225 + mark * 0.035, 0.245, -0.215],
          size: [0.012, 0.003, 0.046],
        });
      }
    } else {
      (layer === 0 ? metal : blue).push({
        position: [coreX, 0.108, 0], size: [0.77, 0.021, 0.63],
      });
    }

    for (const sign of [-1, 1]) {
      for (let pin = 0; pin < 12; pin++) {
        const offset = (pin - 5.5) * 0.065;
        metal.push(
          { position: [coreX + offset, 0.079, sign * 0.469], size: [0.023, 0.016, 0.071] },
          { position: [coreX + sign * 0.545, 0.079, offset], size: [0.069, 0.016, 0.023] },
        );
      }
    }

    // Repeated low-profile packages, solder feet, and ceramic passives share instance batches.
    for (const sign of [-1, 1]) {
      for (let chip = 0; chip < 4; chip++) {
        const x = sign * 1.18;
        const z = (chip - 1.5) * 0.47;
        dark.push({ position: [x, 0.084, z], size: [0.39, 0.03, 0.245] });
        (layer === 1 ? ceramic : metal).push({
          position: [x, 0.106, z], size: [0.325, 0.025, 0.183],
        });
        for (let pin = 0; pin < 5; pin++) {
          for (const edge of [-1, 1]) {
            metal.push({
              position: [x + (pin - 2) * 0.059, 0.075, z + edge * 0.145],
              size: [0.022, 0.011, 0.063],
            });
          }
        }
        ceramic.push({ position: [x - sign * 0.293, 0.082, z + 0.092], size: [0.063, 0.025, 0.105] });
      }
      for (let component = 0; component < 5; component++) {
        const x = -0.71 + component * 0.35;
        dark.push({ position: [x, 0.079, sign * 0.973], size: [0.19, 0.018, 0.095] });
        ceramic.push({ position: [x, 0.094, sign * 0.973], size: [0.127, 0.024, 0.078] });
        metal.push(
          { position: [x - 0.079, 0.084, sign * 0.973], size: [0.037, 0.023, 0.083] },
          { position: [x + 0.079, 0.084, sign * 0.973], size: [0.037, 0.023, 0.083] },
        );
      }
    }

    mounts.forEach(([x, z], index) => {
      dark.push({ position: [x, 0.071, z], size: [0.105, 0.007, 0.105] });
      screwRings.push({ position: [x, 0.079, z], size: [1, 1, 1] });
      metal.push({ position: [x, 0.078, z], size: [0.062, 0.014, 0.062], turn: Math.PI / 4 });
      dark.push({ position: [x, 0.086, z], size: [0.037, 0.002, 0.007], turn: index * Math.PI / 3 });
    });

    const connectorX = (layer - 1) * 0.87;
    metal.push(
      { position: [connectorX, -0.004, 1.379], size: [0.67, 0.094, 0.258] },
      { position: [1.851, -0.007, -0.39], size: [0.229, 0.089, 0.52] },
    );
    dark.push(
      { position: [connectorX, -0.004, 1.513], size: [0.538, 0.047, 0.017] },
      { position: [1.971, -0.007, -0.39], size: [0.018, 0.041, 0.414] },
    );
    for (let pin = 0; pin < 10; pin++) {
      metal.push(
        { position: [connectorX + (pin - 4.5) * 0.048, -0.008, 1.56], size: [0.021, 0.017, 0.108] },
        { position: [2.028, -0.009, -0.39 + (pin - 4.5) * 0.035], size: [0.088, 0.014, 0.015] },
      );
    }
    // A fine comb of milled cooling channels is visible on the near edge in both layouts.
    for (let fin = 0; fin < 19; fin++) {
      dark.push({
        position: [-1.46 + fin * 0.063, -0.005, -1.393],
        size: [0.015, 0.047, 0.012],
      });
    }
    blue.push({ position: [1.48, 0.078, 0.91], size: [0.1, 0.013, 0.033] });

    instances(board, "Silver packages, solder feet and edge connectors", blockGeometry, materials.silver, metal);
    instances(board, "Dark sockets and machined recesses", blockGeometry, materials.dark, dark);
    instances(board, "Porcelain component caps", blockGeometry, materials.porcelain, ceramic);
    instances(board, "Cobalt core and status inlay", blockGeometry, materials.blue, blue);
    instances(board, "Engraved circuit paths", lineGeometry, traceMaterial, traces);
    instances(board, "Through-board vias", discGeometry, traceMaterial, vias);
    instances(board, "Polished captive screws", screwGeometry, materials.silver, screwRings);
  }

  const guideGeometry = resources.track(new THREE.CylinderGeometry(0.021, 0.021, 1, 12));
  const guides = resources.track(new THREE.InstancedMesh(guideGeometry, materials.silver, 8));
  guides.name = "Telescoping layer interconnects";
  guides.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  guides.frustumCulled = false;
  group.add(guides);

  const signalMaterial = resources.track(materials.blue.clone());
  signalMaterial.transparent = true;
  signalMaterial.depthWrite = false;
  const signals = resources.track(new THREE.InstancedMesh(
    resources.track(new THREE.SphereGeometry(0.033, 12, 8)), signalMaterial, 8,
  ));
  signals.name = "Interconnect signal beads";
  signals.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  signals.frustumCulled = false;
  group.add(signals);

  const update: StudyModel["update"] = ({ time, selection, inspection }) => {
    const exploded = clamp(selection);
    const detail = clamp(inspection);
    const spacing = 0.18 + exploded * 0.87;
    const clock = Number.isFinite(time) ? time : 0;
    layers.forEach((board, layer) => {
      board.position.y = (layer - 1) * spacing;
    });
    for (let gap = 0; gap < 2; gap++) {
      mounts.forEach(([x, z], mount) => {
        const index = gap * mounts.length + mount;
        transform.position.set(x, (gap - 0.5) * spacing, z);
        transform.rotation.set(0, 0, 0);
        transform.scale.set(1, spacing - 0.112, 1);
        transform.updateMatrix();
        guides.setMatrixAt(index, transform.matrix);

        const phase = clock * 0.23 + mount * 0.25 + gap * 0.17;
        const progress = ((phase % 1) + 1) % 1;
        transform.position.y = (gap - 1) * spacing + 0.071 + progress * Math.max(0, spacing - 0.142);
        transform.scale.setScalar(0.65 + exploded * 0.35);
        transform.updateMatrix();
        signals.setMatrixAt(index, transform.matrix);
      });
    }
    guides.instanceMatrix.needsUpdate = true;
    signals.instanceMatrix.needsUpdate = true;
    signals.visible = exploded > 0.01;
    signalMaterial.opacity = exploded * 0.88;
    signalMaterial.emissiveIntensity = 0.16 + detail * 0.06;
    materials.silver.roughness = 0.28 - detail * 0.075;
    materials.porcelain.roughness = 0.37 - detail * 0.05;
    materials.blue.roughness = 0.27 - detail * 0.07;
    materials.blue.emissiveIntensity = 0.095 + detail * 0.08;
  };

  update({ time: 0, selection: 1, inspection: 0.58 });
  return { group, update };
}
