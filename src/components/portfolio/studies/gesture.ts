import {
  Box3,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Mesh,
  Object3D,
  Shape,
  Sphere,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";
import { clamp, HAND_EDGES, HAND_TIPS, handPoints, type Point3 } from "./model";
import { studyMaterials, type StudyModel, type StudyResources } from "./resources";

const UP = new Vector3(0, 1, 0);
const FORWARD = new Vector3(0, 0, 1);
const PALM_TRACES: readonly (readonly Point3[])[] = [
  [[-0.025, -1.19, -0.061], [-0.025, -0.89, -0.061], [-0.31, -0.63, -0.061], [-0.35, -0.45, -0.061]],
  [[0.025, -1.19, -0.061], [0.025, -0.83, -0.061], [-0.09, -0.62, -0.061], [-0.09, -0.32, -0.061]],
  [[0.075, -1.14, -0.061], [0.075, -0.79, -0.061], [0.22, -0.57, -0.061], [0.22, -0.39, -0.061]],
  [[0.125, -1.07, -0.061], [0.125, -0.80, -0.061], [0.36, -0.61, -0.061], [0.37, -0.49, -0.061]],
];

function jointRadius(index: number) {
  if (index === 0) return 0.114;
  if (index === 1 || index === 5 || index === 9 || index === 13 || index === 17) return 0.09;
  return 0.071;
}

export function createGestureStudy(resources: StudyResources): StudyModel {
  const group = new Group();
  group.name = "Hand landmarks — example poses";
  const materials = studyMaterials(resources);
  const jointGeometry = resources.track(new SphereGeometry(1, 20, 14));
  const strutGeometry = resources.track(new CylinderGeometry(1, 1, 1, 12));
  const tipRingGeometry = resources.track(new TorusGeometry(1, 0.065, 6, 28));
  const transform = new Object3D();
  const from = new Vector3();
  const direction = new Vector3();

  function instances(geometry: BufferGeometry, material: Material, count: number, name: string) {
    const mesh = resources.track(new InstancedMesh(geometry, material, count));
    mesh.name = name;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.boundingBox = new Box3(new Vector3(-1.9, -1.9, -1.65), new Vector3(1.9, 1.9, 1.65));
    mesh.boundingSphere = mesh.boundingBox.getBoundingSphere(new Sphere());
    group.add(mesh);
    return mesh;
  }

  function sphereAt(mesh: InstancedMesh, index: number, point: Point3, radius: number) {
    transform.position.fromArray(point);
    transform.quaternion.identity();
    transform.scale.setScalar(radius);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
  }

  function strutBetween(
    mesh: InstancedMesh,
    index: number,
    a: Point3,
    b: Point3,
    radius: number,
    start = 0,
    end = 1,
  ) {
    from.fromArray(a);
    direction.fromArray(b).sub(from);
    const length = direction.length();
    transform.position.copy(from).addScaledVector(direction, (start + end) * 0.5);
    direction.multiplyScalar(1 / Math.max(length, 0.0001));
    transform.quaternion.setFromUnitVectors(UP, direction);
    transform.scale.set(radius, length * (end - start), radius);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
  }

  const tipIndices = new Set<number>(HAND_TIPS);
  const jointIndices = Array.from({ length: 21 }, (_, index) => index).filter((index) => !tipIndices.has(index));
  const joints = instances(jointGeometry, materials.silver, jointIndices.length, "Sixteen chrome landmark joints");
  const tips = instances(jointGeometry, materials.blue, HAND_TIPS.length, "Five cobalt fingertips");
  const bones = instances(strutGeometry, materials.silver, HAND_EDGES.length, "Articulated metallic struts");
  const collars = instances(strutGeometry, materials.porcelain, HAND_EDGES.length * 2, "Machined strut collars");
  const tipRings = instances(tipRingGeometry, materials.silver, HAND_TIPS.length, "Fingertip collars");

  const palmOutline = new Shape();
  palmOutline.moveTo(-0.12, -1.30);
  palmOutline.quadraticCurveTo(-0.34, -1.14, -0.38, -0.88);
  palmOutline.lineTo(-0.43, -0.51);
  palmOutline.quadraticCurveTo(-0.45, -0.40, -0.31, -0.35);
  palmOutline.lineTo(-0.10, -0.24);
  palmOutline.quadraticCurveTo(-0.07, -0.20, 0.05, -0.23);
  palmOutline.lineTo(0.33, -0.33);
  palmOutline.quadraticCurveTo(0.46, -0.38, 0.46, -0.53);
  palmOutline.lineTo(0.30, -1.0);
  palmOutline.quadraticCurveTo(0.18, -1.28, 0.05, -1.30);
  palmOutline.closePath();
  const palmGeometry = resources.track(new ExtrudeGeometry(palmOutline, {
    depth: 0.065,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    curveSegments: 10,
  }));
  const palm = new Mesh(palmGeometry, materials.porcelain);
  palm.position.z = -0.16;
  palm.name = "Recessed porcelain palm chassis";
  group.add(palm);

  const traceCount = PALM_TRACES.reduce((sum, trace) => sum + trace.length - 1, 0);
  const circuits = instances(strutGeometry, materials.dark, traceCount, "Fine palm circuit traces");
  const contacts = instances(jointGeometry, materials.silver, PALM_TRACES.length, "Palm trace contacts");
  let traceIndex = 0;
  PALM_TRACES.forEach((trace, index) => {
    for (let segment = 0; segment < trace.length - 1; segment++) {
      strutBetween(circuits, traceIndex++, trace[segment], trace[segment + 1], 0.006);
    }
    sphereAt(contacts, index, trace[trace.length - 1], 0.018);
  });
  circuits.instanceMatrix.needsUpdate = true;
  contacts.instanceMatrix.needsUpdate = true;

  const wrist = new Mesh(resources.track(new CylinderGeometry(0.13, 0.18, 0.18, 32, 1, true)), materials.silver);
  wrist.position.y = -1.67;
  wrist.name = "Machined wrist ferrule";
  const wristRim = new Mesh(resources.track(new TorusGeometry(0.18, 0.021, 10, 40)), materials.silver);
  wristRim.rotation.x = Math.PI / 2;
  wristRim.position.y = -1.76;
  const wristInset = new Mesh(resources.track(new TorusGeometry(0.13, 0.013, 8, 32)), materials.dark);
  wristInset.rotation.x = Math.PI / 2;
  wristInset.position.y = -1.58;
  group.add(wrist, wristRim, wristInset);

  const scan = new Group();
  scan.name = "Illustrative palm scan";
  const scanDot = new Mesh(jointGeometry, materials.blue);
  scanDot.scale.setScalar(0.02);
  const scanTrail = new Mesh(strutGeometry, materials.blue);
  scanTrail.scale.set(0.007, 0.085, 0.007);
  scanTrail.position.y = -0.044;
  scan.add(scanDot, scanTrail);
  scan.position.set(0.025, -1.06, -0.042);
  group.add(scan);
  let previousSelection = Number.NaN;

  const update: StudyModel["update"] = ({ time: frameTime, selection: frameSelection }) => {
    const selection = clamp(frameSelection, 0, 2);
    if (selection !== previousSelection) {
      const points = handPoints(selection);
      jointIndices.forEach((landmark, index) => sphereAt(joints, index, points[landmark], jointRadius(landmark)));
      HAND_EDGES.forEach(([a, b], index) => {
        const radius = a === 0 || b - a === 4 ? 0.021 : 0.026;
        strutBetween(bones, index, points[a], points[b], radius);
        strutBetween(collars, index * 2, points[a], points[b], radius * 1.36, 0.18, 0.27);
        strutBetween(collars, index * 2 + 1, points[a], points[b], radius * 1.36, 0.73, 0.82);
      });
      const thumb = points[HAND_TIPS[0]];
      const indexTip = points[HAND_TIPS[1]];
      const pinchDistance = Math.hypot(thumb[0] - indexTip[0], thumb[1] - indexTip[1], thumb[2] - indexTip[2]);
      HAND_TIPS.forEach((landmark, index) => {
        const radius = index < 2 ? Math.min(0.083, Math.max(0.027, pinchDistance * 0.46)) : 0.083;
        sphereAt(tips, index, points[landmark], radius);
        from.fromArray(points[landmark - 1]);
        direction.fromArray(points[landmark]).sub(from).normalize();
        transform.position.fromArray(points[landmark]).addScaledVector(direction, -radius * 0.18);
        transform.quaternion.setFromUnitVectors(FORWARD, direction);
        transform.scale.setScalar(radius * 1.12);
        transform.updateMatrix();
        tipRings.setMatrixAt(index, transform.matrix);
      });
      for (const mesh of [joints, tips, bones, collars, tipRings]) mesh.instanceMatrix.needsUpdate = true;
      previousSelection = selection;
    }
    const time = Number.isFinite(frameTime) ? frameTime : 0;
    scan.position.y = -1.03 + Math.sin(time * 0.45) * 0.085;
  };

  update({ time: 0, selection: 0, inspection: 0.58 });
  return { group, update };
}
