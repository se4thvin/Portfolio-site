import {
  Box3,
  BufferAttribute,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Sphere,
  Vector3,
  Vector4,
} from "three";
import { FILAMENT_DENSITY } from "./density";
import { normalizeSpacing, profileAt, RIBBON_HALF_LENGTH } from "./surface";
import type { FilamentSpacing } from "./surface";

export type SculptureQuality = "low" | "high";

const SURFACE_VERTEX = /* glsl */ `
attribute float aFilament;
uniform vec4 uHeight;
uniform vec4 uDepth;
uniform vec4 uTwist;
uniform vec3 uWidth;
uniform vec3 uSpacing;
uniform float uStripCount;
uniform float uHalfLength;
varying float vStrand;
varying vec3 vStrandTangent;

void filamentFrame(
  float t, float v,
  out vec3 center, out vec3 tangent, out vec3 across, out float span
) {
  float p = t < 0.0 ? t + 1.0 : t;
  float left = t < 0.0 ? uSpacing.x : uSpacing.y;
  float right = t < 0.0 ? uSpacing.y : uSpacing.z;
  float blend = p * p * (3.0 - 2.0 * p);
  float spread = exp(mix(left, right, blend) * 0.8);
  float spreadDerivative = spread * 0.8 * (right - left) * 6.0 * p * (1.0 - p);

  vec4 frequency = PI * vec4(uHeight.y, uHeight.w, uDepth.y, uDepth.w);
  vec4 phase = frequency * t;
  vec4 s = sin(phase);
  vec4 c = cos(phase);
  float height = uHeight.x * s.x + uHeight.z * c.y;
  float heightDerivative = uHeight.x * frequency.x * c.x - uHeight.z * frequency.y * s.y;
  float depth = uDepth.x * c.z + uDepth.z * s.w;
  float depthDerivative = -uDepth.x * frequency.z * s.z + uDepth.z * frequency.w * c.w;

  vec2 twistFrequency = PI * vec2(uTwist.z, 2.15);
  vec2 twistPhase = twistFrequency * t;
  vec2 twistSin = sin(twistPhase);
  vec2 twistCos = cos(twistPhase);
  float angle = uTwist.x + uTwist.y * twistSin.x + uTwist.w * twistSin.y;
  float angleDerivative = uTwist.y * twistFrequency.x * twistCos.x + uTwist.w * twistFrequency.y * twistCos.y;
  float widthPhase = PI * uWidth.z * t;
  float width = uWidth.x + uWidth.y * cos(widthPhase);
  float widthDerivative = -uWidth.y * PI * uWidth.z * sin(widthPhase);
  span = width * spread;
  float spanDerivative = widthDerivative * spread + width * spreadDerivative;
  float ca = cos(angle);
  float sa = sin(angle);

  center = vec3(uHalfLength * t, height + v * span * ca, depth + v * span * sa);
  tangent = normalize(vec3(
    uHalfLength,
    heightDerivative + v * (spanDerivative * ca - span * sa * angleDerivative),
    depthDerivative + v * (spanDerivative * sa + span * ca * angleDerivative)
  ));
  across = vec3(0.0, ca, sa);
}
`;
const SURFACE_FRAGMENT = /* glsl */ `
uniform float uFilamentCount;
uniform float uBundleCount;
varying float vStrand;
varying vec3 vStrandTangent;

float strandVisibility(float phase) {
  // Derivatives must precede any wrapping of the periodic coordinate.
  // Unresolvable grooves converge to their mean, not a moire pattern.
  return 1.0 - smoothstep(0.12, 0.5, fwidth(phase));
}
`;

export function createFilaments(quality: SculptureQuality) {
  const density = FILAMENT_DENSITY[quality];
  const { strips, segments } = density;
  const ringSize = 2;
  const positions = new Float32Array((segments + 1) * ringSize * 3);
  const uvs = new Float32Array((segments + 1) * ringSize * 2);
  const indices: number[] = [];
  const lanes = new Float32Array(strips);

  for (let lane = 0; lane < strips; lane++) {
    lanes[lane] = (lane / strips) * 2 - 1;
  }
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j < ringSize; j++) {
      const vertex = i * ringSize + j;
      positions[vertex * 3] = (i / segments) * 2 - 1;
      positions[vertex * 3 + 1] = j;
      uvs[vertex * 2] = i / segments;
      uvs[vertex * 2 + 1] = j;
      if (i < segments && j === 0) {
        const next = vertex + ringSize;
        indices.push(vertex, next, vertex + 1, next, next + 1, vertex + 1);
      }
    }
  }

  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
  geometry.setAttribute("aFilament", new InstancedBufferAttribute(lanes, 1));
  geometry.setIndex(indices);
  geometry.instanceCount = strips;
  // The position attribute carries equation parameters, not world positions.
  // These conservative bounds include all profiles and allowed spread values.
  geometry.boundingBox = new Box3(
    new Vector3(-RIBBON_HALF_LENGTH - 0.1, -3.4, -3.4),
    new Vector3(RIBBON_HALF_LENGTH + 0.1, 3.4, 3.4),
  );
  geometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new Sphere());

  const uniforms = {
    uHeight: { value: new Vector4() },
    uDepth: { value: new Vector4() },
    uTwist: { value: new Vector4() },
    uWidth: { value: new Vector3() },
    uSpacing: { value: new Vector3() },
    uStripCount: { value: strips },
    uHalfLength: { value: RIBBON_HALF_LENGTH },
    uFilamentCount: { value: density.strands },
    uBundleCount: { value: density.bundles },
    uPixelWorld: { value: 0.005 },
  };
  const material = new MeshPhysicalMaterial({
    color: 0xc4cdd2,
    metalness: 0.94,
    roughness: 0.265,
    envMapIntensity: 1.2,
    anisotropy: 0.55,
    anisotropyRotation: Math.PI / 2,
    side: DoubleSide,
    clearcoat: 0,
    alphaToCoverage: true,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${SURFACE_VERTEX}`)
      .replace(
        "#include <beginnormal_vertex>",
        `vec3 filamentCenter;
        vec3 filamentTangent;
        vec3 filamentAcross;
        float filamentSpan;
        float across = aFilament + position.y * 2.0 / uStripCount;
        filamentFrame(position.x, across, filamentCenter, filamentTangent, filamentAcross, filamentSpan);
        vec3 objectNormal = normalize(cross(filamentTangent, filamentAcross));
        vStrand = (across + 1.0) * 0.5;
        vStrandTangent = normalize(mat3(modelViewMatrix) * filamentTangent);
        #ifdef USE_UV
          vUv = vec2(position.x * 0.5 + 0.5, vStrand);
        #endif`,
      )
      .replace("#include <begin_vertex>", "vec3 transformed = filamentCenter;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\n${SURFACE_FRAGMENT}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float microPhase = vStrand * uFilamentCount;
        float finePhase = vStrand * uBundleCount * 4.0;
        float bundlePhase = vStrand * uBundleCount;
        float microVisibility = strandVisibility(microPhase);
        float fineVisibility = strandVisibility(finePhase);
        float bundleVisibility = strandVisibility(bundlePhase);
        float micro = cos(PI2 * microPhase) * microVisibility;
        float fine = cos(PI2 * finePhase) * fineVisibility;
        float bundle = cos(PI2 * bundlePhase) * bundleVisibility;
        float edgeWidth = max(fwidth(vStrand), 0.00001);
        float cobalt = clamp(
          (min(vStrand + edgeWidth * 0.5, 0.715) - max(vStrand - edgeWidth * 0.5, 0.69)) / edgeWidth,
          0.0, 1.0
        );
        diffuseColor.rgb *= 0.87 + micro * 0.05 + fine * 0.05 + bundle * 0.09;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01, 0.035, 0.95), cobalt);`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor += 0.075 * (1.0 - microVisibility);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 strandAlong = normalize(vStrandTangent - normal * dot(vStrandTangent, normal));
        vec3 strandAcross = normalize(cross(normal, strandAlong));
        float grooveSlope = sin(PI2 * microPhase) * microVisibility * 0.2
          + sin(PI2 * finePhase) * fineVisibility * 0.13
          + sin(PI2 * bundlePhase) * bundleVisibility * 0.1;
        normal = normalize(normal + strandAcross * grooveSlope);
        #ifdef USE_ANISOTROPY
          strandAlong = normalize(vStrandTangent - normal * dot(vStrandTangent, normal));
          tbn = mat3(strandAlong, normalize(cross(normal, strandAlong)), normal);
        #endif`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.38, cobalt);",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.0, 0.003, 0.075) * cobalt;",
      );
  };
  material.customProgramCacheKey = () => "dense-parametric-filament-field-v5";
  const mesh = new Mesh(geometry, material);
  const group = new Group();
  group.add(mesh);
  let previousShape = Number.NaN;

  return {
    group,
    setShape(shape: number) {
      if (shape === previousShape) return;
      previousShape = shape;
      const profile = profileAt(shape);
      uniforms.uHeight.value.fromArray(profile.height);
      uniforms.uDepth.value.fromArray(profile.depth);
      uniforms.uTwist.value.fromArray(profile.twist);
      uniforms.uWidth.value.fromArray(profile.width);
    },
    setSpacing(spacing: FilamentSpacing) {
      uniforms.uSpacing.value.fromArray(normalizeSpacing(spacing));
    },
    setPixelWorld(size: number) {
      uniforms.uPixelWorld.value = size;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
