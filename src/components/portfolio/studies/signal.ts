import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  Sphere,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from "three";
import { clamp, signalPoint } from "./model";
import { studyMaterials, type StudyModel, type StudyResources } from "./resources";

type Filament = {
  axis: "u" | "v";
  fixed: number;
  segments: number;
  radius: number;
  lift?: number;
  followsInspection?: boolean;
};

const RADIAL_SEGMENTS = 6;
const SIGNAL_V = 0.5;
const SECTION_SEGMENTS = 48;

function boundSurface(geometry: BufferGeometry) {
  geometry.boundingBox = new Box3(new Vector3(-3, -1.4, -1.7), new Vector3(3, 1.4, 1.7));
  geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new Sphere());
}

function filamentBundle(resources: StudyResources, filaments: readonly Filament[], material: Material) {
  const vertexCount = filaments.reduce((sum, filament) => sum + (filament.segments + 1) * RADIAL_SEGMENTS, 0);
  const indexCount = filaments.reduce((sum, filament) => sum + filament.segments * RADIAL_SEGMENTS * 6, 0);
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = new Uint16Array(indexCount);
  const centers = new Float32Array((Math.max(...filaments.map(({ segments }) => segments)) + 1) * 3);
  const radialCos = Float32Array.from({ length: RADIAL_SEGMENTS }, (_, index) => Math.cos(index / RADIAL_SEGMENTS * Math.PI * 2));
  const radialSin = Float32Array.from({ length: RADIAL_SEGMENTS }, (_, index) => Math.sin(index / RADIAL_SEGMENTS * Math.PI * 2));
  let vertexOffset = 0;
  let indexOffset = 0;

  for (const filament of filaments) {
    for (let segment = 0; segment < filament.segments; segment++) {
      for (let radial = 0; radial < RADIAL_SEGMENTS; radial++) {
        const a = vertexOffset + segment * RADIAL_SEGMENTS + radial;
        const b = vertexOffset + segment * RADIAL_SEGMENTS + (radial + 1) % RADIAL_SEGMENTS;
        const c = b + RADIAL_SEGMENTS;
        const d = a + RADIAL_SEGMENTS;
        indices[indexOffset++] = a;
        indices[indexOffset++] = b;
        indices[indexOffset++] = d;
        indices[indexOffset++] = b;
        indices[indexOffset++] = c;
        indices[indexOffset++] = d;
      }
    }
    vertexOffset += (filament.segments + 1) * RADIAL_SEGMENTS;
  }

  const geometry = resources.track(new BufferGeometry());
  const positionAttribute = new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage);
  const normalAttribute = new BufferAttribute(normals, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", positionAttribute);
  geometry.setAttribute("normal", normalAttribute);
  geometry.setIndex(new BufferAttribute(indices, 1));
  boundSurface(geometry);
  const mesh = new Mesh(geometry, material);

  function update(time: number, inspection: number) {
    let offset = 0;
    for (const filament of filaments) {
      const fixed = filament.followsInspection ? inspection : filament.fixed;
      for (let segment = 0; segment <= filament.segments; segment++) {
        const t = segment / filament.segments;
        const point = filament.axis === "u" ? signalPoint(t, fixed, time) : signalPoint(fixed, t, time);
        centers[segment * 3] = point[0];
        centers[segment * 3 + 1] = point[1] + (filament.lift ?? 0);
        centers[segment * 3 + 2] = point[2];
      }

      for (let segment = 0; segment <= filament.segments; segment++) {
        const center = segment * 3;
        const before = Math.max(0, segment - 1) * 3;
        const after = Math.min(filament.segments, segment + 1) * 3;
        let tx = centers[after] - centers[before];
        let ty = centers[after + 1] - centers[before + 1];
        let tz = centers[after + 2] - centers[before + 2];
        const length = Math.hypot(tx, ty, tz);
        tx /= length;
        ty /= length;
        tz /= length;
        const horizontalLength = Math.hypot(tx, tz);
        const bx = -tz / horizontalLength;
        const bz = tx / horizontalLength;
        const nx = -bz * ty;
        const ny = bz * tx - bx * tz;
        const nz = bx * ty;

        for (let radial = 0; radial < RADIAL_SEGMENTS; radial++) {
          const normalX = nx * radialCos[radial] + bx * radialSin[radial];
          const normalY = ny * radialCos[radial];
          const normalZ = nz * radialCos[radial] + bz * radialSin[radial];
          positions[offset] = centers[center] + normalX * filament.radius;
          positions[offset + 1] = centers[center + 1] + normalY * filament.radius;
          positions[offset + 2] = centers[center + 2] + normalZ * filament.radius;
          normals[offset] = normalX;
          normals[offset + 1] = normalY;
          normals[offset + 2] = normalZ;
          offset += 3;
        }
      }
    }
    positionAttribute.needsUpdate = true;
    normalAttribute.needsUpdate = true;
  }

  return { mesh, update };
}

export function createSignalStudy(resources: StudyResources): StudyModel {
  const group = new Group();
  group.name = "Signal exploration — illustrative field";
  const materials = studyMaterials(resources);
  const filaments: Filament[] = Array.from({ length: 31 }, (_, index) => ({
    axis: "u",
    fixed: index / 30,
    segments: 96,
    radius: index % 5 === 0 ? 0.016 : 0.0115,
  }));
  for (let index = 0; index <= 4; index++) {
    filaments.push({ axis: "v", fixed: index / 4, segments: SECTION_SEGMENTS, radius: 0.008 });
  }
  const field = filamentBundle(resources, filaments, materials.silver);
  field.mesh.name = "Thirty-one flowing silver ridges";
  const trace = filamentBundle(resources, [{
    axis: "u", fixed: SIGNAL_V, segments: 112, radius: 0.021, lift: 0.022,
  }], materials.blue);
  trace.mesh.name = "Cobalt signal";
  const section = filamentBundle(resources, [{
    axis: "v", fixed: 0, segments: SECTION_SEGMENTS, radius: 0.023, lift: 0.035, followsInspection: true,
  }], materials.blue);
  section.mesh.name = "Inspection cross-section";
  group.add(field.mesh, trace.mesh, section.mesh);

  const finMaterial = resources.track(materials.blue.clone());
  finMaterial.transparent = true;
  finMaterial.opacity = 0.11;
  finMaterial.depthWrite = false;
  finMaterial.side = DoubleSide;
  const finGeometry = resources.track(new BufferGeometry());
  const finPositions = new Float32Array((SECTION_SEGMENTS + 1) * 6);
  const finNormals = new Float32Array(finPositions.length);
  const finIndices = new Uint16Array(SECTION_SEGMENTS * 6);
  for (let segment = 0; segment <= SECTION_SEGMENTS; segment++) {
    finNormals[segment * 6] = -1;
    finNormals[segment * 6 + 3] = -1;
    if (segment === SECTION_SEGMENTS) continue;
    const top = segment * 2;
    finIndices.set([top, top + 1, top + 2, top + 1, top + 3, top + 2], segment * 6);
  }
  const finAttribute = new BufferAttribute(finPositions, 3).setUsage(DynamicDrawUsage);
  finGeometry.setAttribute("position", finAttribute);
  finGeometry.setAttribute("normal", new BufferAttribute(finNormals, 3));
  finGeometry.setIndex(new BufferAttribute(finIndices, 1));
  boundSurface(finGeometry);
  const fin = new Mesh(finGeometry, finMaterial);
  fin.name = "Translucent inspection fin";
  group.add(fin);

  const beadGeometry = resources.track(new SphereGeometry(1, 16, 12));
  const endcaps = resources.track(new InstancedMesh(beadGeometry, materials.blue, 2));
  endcaps.instanceMatrix.setUsage(DynamicDrawUsage);
  endcaps.boundingBox = new Box3(new Vector3(-3, -1.4, -1.7), new Vector3(3, 1.4, 1.7));
  endcaps.boundingSphere = endcaps.boundingBox.getBoundingSphere(new Sphere());
  group.add(endcaps);
  const marker = new Group();
  const bead = new Mesh(beadGeometry, materials.porcelain);
  bead.scale.setScalar(0.048);
  const markerRing = new Mesh(resources.track(new TorusGeometry(0.079, 0.009, 8, 32)), materials.blue);
  markerRing.rotation.x = -0.25;
  marker.add(bead, markerRing);
  marker.name = "Selected signal intersection";
  group.add(marker);
  const transform = new Object3D();
  let previousTime = Number.NaN;
  let previousInspection = Number.NaN;

  const update: StudyModel["update"] = ({ time: frameTime, inspection: frameInspection }) => {
    const time = Number.isFinite(frameTime) ? frameTime : 0;
    const inspection = clamp(frameInspection);
    const timeChanged = time !== previousTime;
    if (timeChanged) {
      field.update(time, inspection);
      trace.update(time, inspection);
    }
    if (timeChanged || inspection !== previousInspection) {
      section.update(time, inspection);
      for (let segment = 0; segment <= SECTION_SEGMENTS; segment++) {
        const point = signalPoint(inspection, segment / SECTION_SEGMENTS, time);
        const offset = segment * 6;
        finPositions[offset] = point[0];
        finPositions[offset + 1] = point[1] + 0.03;
        finPositions[offset + 2] = point[2];
        finPositions[offset + 3] = point[0];
        finPositions[offset + 4] = point[1] - 0.18;
        finPositions[offset + 5] = point[2];
      }
      finAttribute.needsUpdate = true;
      for (let end = 0; end < 2; end++) {
        const point = signalPoint(inspection, end, time);
        transform.position.set(point[0], point[1] + 0.035, point[2]);
        transform.scale.setScalar(0.039);
        transform.updateMatrix();
        endcaps.setMatrixAt(end, transform.matrix);
      }
      endcaps.instanceMatrix.needsUpdate = true;
      const selected = signalPoint(inspection, SIGNAL_V, time);
      marker.position.set(selected[0], selected[1] + 0.05, selected[2] + 0.012);
    }
    previousTime = time;
    previousInspection = inspection;
  };

  update({ time: 0, selection: 0, inspection: 0.58 });
  return { group, update };
}
