import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, NETWORK_NODES, NETWORK_ROUTES, routePoint, type Point3 } from "./model";
import { studyMaterials, type StudyModel, type StudyResources } from "./resources";

class CableCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly route: number, private readonly strand: number) {
    super();
  }

  getPoint(t: number, target = new THREE.Vector3()) {
    const point = routePoint(this.route, t, this.strand);
    return target.set(point[0], point[1], point[2]);
  }
}

function relayBezel(inner: number, outer: number, depth: number) {
  const bevel = Math.min(0.018, depth * 0.2);
  const half = depth / 2;
  const profile = [
    [inner + bevel, -half], [outer - bevel, -half],
    [outer, -half + bevel], [outer, half - bevel],
    [outer - bevel, half], [inner + bevel, half],
    [inner, half - bevel], [inner, -half + bevel],
    [inner + bevel, -half],
  ];
  return new THREE.LatheGeometry(profile.map(([radius, z]) => new THREE.Vector2(radius, z)), 64)
    .rotateX(Math.PI / 2);
}

export function createNetworkStudy(resources: StudyResources): StudyModel {
  const group = new THREE.Group();
  group.name = "Network routing sculpture";
  const materials = studyMaterials(resources);
  const silver = materials.silver.color.clone();
  const muted = materials.dark.color.clone().lerp(silver, 0.42);
  const parts: Record<"silver" | "dark" | "porcelain", THREE.BufferGeometry[]> = {
    silver: [], dark: [], porcelain: [],
  };
  const transform = new THREE.Object3D();
  const fasteners: Point3[] = [];
  const cores: THREE.MeshStandardMaterial[] = [];

  function place(
    geometry: THREE.BufferGeometry,
    finish: keyof typeof parts,
    position: Point3,
    rotation: Point3 = [0, 0, 0],
    scale: Point3 = [1, 1, 1],
  ) {
    resources.track(geometry);
    transform.position.set(...position);
    transform.rotation.set(...rotation);
    transform.scale.set(...scale);
    transform.updateMatrix();
    geometry.applyMatrix4(transform.matrix);
    parts[finish].push(geometry);
  }

  function ring(radius: number, tube: number, finish: keyof typeof parts, position: Point3) {
    place(new THREE.TorusGeometry(radius, tube, 10, 80), finish, position);
  }

  NETWORK_NODES.forEach(([x, y, z], index) => {
    const gateway = index === 1;
    const outer = gateway ? 0.55 : 0.325;
    const inner = gateway ? 0.275 : 0.177;
    place(relayBezel(inner, outer, gateway ? 0.21 : 0.155), "silver", [x, y, z]);
    place(
      new THREE.CylinderGeometry(outer * 0.9, outer * 0.94, 0.07, 48),
      "porcelain", [x, y, z - 0.105], [Math.PI / 2, 0, 0],
    );
    ring(outer - 0.021, 0.027, "silver", [x, y, z - 0.076]);
    ring(inner + 0.008, 0.014, "dark", [x, y, z + 0.092]);
    ring(outer * 0.81, 0.011, "dark", [x, y, z + 0.106]);
    ring(outer * 0.9, 0.009, "porcelain", [x, y, z + 0.109]);
    ring(inner + 0.035, 0.018, "silver", [x, y, z + 0.115]);

    const coreMaterial = resources.track(materials.blue.clone());
    const core = new THREE.Mesh(
      resources.track(new THREE.SphereGeometry(inner * 0.91, 32, 20)), coreMaterial,
    );
    core.name = gateway ? "Gateway cobalt lens" : `Terminal ${index} cobalt lens`;
    core.position.set(x, y, z + 0.084);
    core.scale.z = gateway ? 0.64 : 0.51;
    group.add(core);
    cores.push(coreMaterial);

    const teeth = gateway ? 48 : 24;
    for (let tooth = 0; tooth < teeth; tooth++) {
      const angle = tooth / teeth * Math.PI * 2;
      place(
        new THREE.BoxGeometry(gateway ? 0.013 : 0.009, 0.03, 0.032),
        "dark",
        [x + Math.cos(angle) * (outer - 0.002), y + Math.sin(angle) * (outer - 0.002), z],
        [0, 0, angle - Math.PI / 2],
      );
    }
    const boltCount = gateway ? 8 : 4;
    for (let bolt = 0; bolt < boltCount; bolt++) {
      const angle = bolt / boltCount * Math.PI * 2 + Math.PI / 4;
      fasteners.push([
        x + Math.cos(angle) * outer * 0.72,
        y + Math.sin(angle) * outer * 0.72,
        z + (gateway ? 0.116 : 0.092),
      ]);
    }
  });

  // A deep, open concentric cage keeps the relay sculptural from oblique views.
  ring(0.625, 0.021, "silver", [0, 0, -0.04]);
  ring(0.606, 0.012, "porcelain", [0, 0, -0.12]);
  ring(0.393, 0.016, "silver", [0, 0, 0.125]);
  for (let spoke = 0; spoke < 8; spoke++) {
    const angle = spoke / 8 * Math.PI * 2;
    place(
      new THREE.BoxGeometry(0.033, 0.1, 0.061), "silver",
      [Math.cos(angle) * 0.579, Math.sin(angle) * 0.579, -0.04],
      [0, 0, angle - Math.PI / 2],
    );
  }
  for (const finish of ["silver", "dark", "porcelain"] as const) {
    const geometry = mergeGeometries(parts[finish], false);
    if (!geometry) throw new Error(`Unable to merge ${finish} network hardware`);
    const mesh = new THREE.Mesh(resources.track(geometry), materials[finish]);
    mesh.name = `Machined ${finish} relay hardware`;
    group.add(mesh);
  }

  const boltGeometry = resources.track(new THREE.CylinderGeometry(0.022, 0.024, 0.013, 12));
  const bolts = resources.track(new THREE.InstancedMesh(boltGeometry, materials.silver, fasteners.length));
  bolts.name = "Relay fasteners";
  fasteners.forEach((position, index) => {
    transform.position.set(...position);
    transform.rotation.set(Math.PI / 2, 0, 0);
    transform.scale.setScalar(1);
    transform.updateMatrix();
    bolts.setMatrixAt(index, transform.matrix);
  });
  bolts.instanceMatrix.needsUpdate = true;
  group.add(bolts);

  const securityMaterial = resources.track(materials.blue.clone());
  securityMaterial.transparent = true;
  securityMaterial.depthWrite = false;
  const securityRing = new THREE.Mesh(
    resources.track(new THREE.TorusGeometry(0.663, 0.013, 10, 112)),
    securityMaterial,
  );
  securityRing.name = "Protective gateway boundary";
  securityRing.position.z = -0.044;
  group.add(securityRing);

  const packetGeometry = resources.track(new THREE.CapsuleGeometry(0.025, 0.071, 3, 8));
  const routeMaterials: THREE.MeshStandardMaterial[] = [];
  const packets: THREE.InstancedMesh<THREE.CapsuleGeometry, THREE.MeshStandardMaterial>[] = [];
  NETWORK_ROUTES.forEach((_route, index) => {
    const filaments: THREE.BufferGeometry[] = [];
    for (let strand = -11; strand <= 11; strand++) {
      filaments.push(resources.track(new THREE.TubeGeometry(
        new CableCurve(index, strand * 0.0135), 96, 0.0055, 6, false,
      )));
    }
    const geometry = mergeGeometries(filaments, false);
    if (!geometry) throw new Error(`Unable to merge network route ${index}`);
    const material = resources.track(materials.silver.clone());
    const cable = new THREE.Mesh(resources.track(geometry), material);
    cable.name = `Route ${index} · 23 silver filaments`;
    group.add(cable);
    routeMaterials.push(material);

    const packetMaterial = resources.track(materials.blue.clone());
    packetMaterial.transparent = true;
    packetMaterial.depthWrite = false;
    const train = resources.track(new THREE.InstancedMesh(packetGeometry, packetMaterial, 12));
    train.name = `Route ${index} cobalt packets`;
    train.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Instance positions change; this tiny fixed sculpture needs no per-frame bound recomputation.
    train.frustumCulled = false;
    group.add(train);
    packets.push(train);
  });

  const tangent = new THREE.Vector3();
  const axis = new THREE.Vector3(0, 1, 0);
  const weights = [0, 0, 0];

  const update: StudyModel["update"] = ({ time, selection, inspection }) => {
    const selected = clamp(selection, 0, 2);
    const detail = clamp(inspection);
    const clock = Number.isFinite(time) ? time : 0;
    for (let kind = 0; kind < weights.length; kind++) {
      weights[kind] = Math.max(0, 1 - Math.abs(selected - kind));
    }

    NETWORK_ROUTES.forEach((route, index) => {
      const emphasis = weights[route.kind];
      routeMaterials[index].color.copy(muted).lerp(silver, 0.2 + emphasis * 0.8);
      routeMaterials[index].roughness = 0.31 - emphasis * 0.09 - detail * 0.025;
      const train = packets[index];
      train.visible = emphasis > 0.001;
      train.material.opacity = emphasis * (0.83 + detail * 0.17);
      train.material.emissiveIntensity = 0.14 + emphasis * 0.16;
      for (let packet = 0; packet < 4; packet++) {
        for (let trail = 0; trail < 3; trail++) {
          const phase = clock * (0.105 + index * 0.009) + packet / 4 + index * 0.137 - trail * 0.022;
          const t = ((phase % 1) + 1) % 1;
          const point = routePoint(index, t);
          const before = routePoint(index, Math.max(0, t - 0.002));
          const after = routePoint(index, Math.min(1, t + 0.002));
          tangent.set(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
          transform.position.set(point[0], point[1], point[2] + 0.024);
          transform.quaternion.setFromUnitVectors(axis, tangent);
          const size = trail === 0 ? 1 : trail === 1 ? 0.52 : 0.29;
          transform.scale.setScalar(size);
          transform.updateMatrix();
          train.setMatrixAt(packet * 3 + trail, transform.matrix);
        }
      }
      train.instanceMatrix.needsUpdate = true;
    });

    cores.forEach((material, index) => {
      const emphasis = index === 1 ? 1 : index === 0 ? weights[0] : Math.max(weights[1], weights[2]);
      material.emissiveIntensity = 0.065 + emphasis * 0.17 + detail * 0.035;
      material.roughness = 0.25 - detail * 0.065;
    });
    securityMaterial.opacity = 0.055 + weights[2] * 0.945;
    securityMaterial.emissiveIntensity = 0.04 + weights[2] * 0.24;
  };

  update({ time: 0, selection: 0, inspection: 0.58 });
  return { group, update };
}
