// GLSL for the Plate hero. Generated from the centerpiece lab; edit the scene block, not the shared library.
// Pass 1 (SCENE_FRAG) runs once per character cell and writes density + accent.
// Pass 2 (GLYPH_FRAG) stamps a glyph from a coverage-sorted atlas into every cell.

export const VERT = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;

const LIB = `
#define PI 3.141592653589793
#define TAU 6.283185307179586
const vec3 PAPER = vec3(0.949, 0.953, 0.933);
const vec3 INK = vec3(0.137, 0.165, 0.149);
const vec3 MUTED = vec3(0.384, 0.420, 0.400);
const vec3 BLUE = vec3(0.176, 0.294, 1.0);
const vec3 RULE = vec3(0.851, 0.867, 0.835);
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uMouseVel;
uniform float uMouseOn;
uniform float uDown;
uniform float uClickAge;
uniform vec2 uClickPos;
uniform vec4 uTrail[16];
uniform vec4 uP0;
uniform vec4 uP1;
uniform vec4 uP2;
uniform vec4 uP3;
uniform vec4 uPts[64];
uniform int uPtsN;
uniform vec4 uClear;
uniform float uAspect;
uniform float uZoom;
uniform float uMobile;
float hash11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3 mod289(vec3 x){ return x - floor(x*(1.0/289.0))*289.0; }
vec4 mod289(vec4 x){ return x - floor(x*(1.0/289.0))*289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+10.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314*r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_*D.wyz - D.xzx;
  vec4 j = p - 49.0*floor(p*ns.z*ns.z);
  vec4 x_ = floor(j*ns.z);
  vec4 y_ = floor(j - 7.0*x_);
  vec4 x = x_*ns.x + ns.yyyy;
  vec4 y = y_*ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m*m;
  return 105.0*dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
float fbm3(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a*snoise(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
vec3 curl3(vec3 p){
  const float e = 0.08;
  vec3 dx = vec3(e,0,0), dy = vec3(0,e,0), dz = vec3(0,0,e);
  float n1 = snoise(p + dy + 31.4), n2 = snoise(p - dy + 31.4), n3 = snoise(p + dz + 31.4), n4 = snoise(p - dz + 31.4);
  float m1 = snoise(p + dz - 11.7), m2 = snoise(p - dz - 11.7), m3 = snoise(p + dx - 11.7), m4 = snoise(p - dx - 11.7);
  float k1 = snoise(p + dx + 57.3), k2 = snoise(p - dx + 57.3), k3 = snoise(p + dy + 57.3), k4 = snoise(p - dy + 57.3);
  return vec3((n1 - n2) - (n3 - n4), (m1 - m2) - (m3 - m4), (k1 - k2) - (k3 - k4)) / (2.0*e);
}
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5*(b-a)/k, 0.0, 1.0); return mix(b, a, h) - k*h*(1.0-h); }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c,0.0,-s, 0.0,1.0,0.0, s,0.0,c); }
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1.0,0.0,0.0, 0.0,c,s, 0.0,-s,c); }
mat3 rotZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0.0, -s,c,0.0, 0.0,0.0,1.0); }
float sdBox2(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdRect(vec2 p, vec2 a, vec2 b){ vec2 c = 0.5*(a + b), h = 0.5*(b - a); return sdBox2(p - c, h); }
float sdBox3(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdTorus(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba)/dot(ba, ba), 0.0, 1.0); return length(pa - ba*h) - r; }
// 1 inside the headline rectangle (+margin), fading to 0 outside: use it to keep the name legible
float nameMask(vec2 p, float margin){ return 1.0 - smoothstep(0.0, margin, sdRect(p, uClear.xy, uClear.zw)); }
// Studio environment for chrome / glossy reflections (r = reflection vector, view space, y up, +z toward the viewer)
float studioEnv(vec3 r){
  float key = smoothstep(0.22, 0.9, r.y);
  float stripR = (1.0 - smoothstep(0.0, 0.10, abs(r.x - 0.58))) * smoothstep(-0.35, 0.25, r.y);
  float stripL = (1.0 - smoothstep(0.0, 0.07, abs(r.x + 0.72))) * smoothstep(-0.2, 0.35, r.y) * 0.75;
  float room = smoothstep(0.1, 0.9, r.z) * 0.55;
  float floorB = (1.0 - smoothstep(-0.7, -0.08, r.y)) * 0.62;
  float horizon = 1.0 - smoothstep(0.0, 0.16, abs(r.y + 0.02));
  float e = max(max(key, stripR), max(stripL, max(room, floorB)));
  return clamp(e*(1.0 - 0.85*horizon), 0.0, 1.0);
}
// thin blue "horizon" line seen in reflections – the site's accent
float studioAccent(vec3 r){ float line = abs(r.y - 0.16 - 0.10*sin(r.x*2.4 + uTime*0.35)); return (1.0 - smoothstep(0.012, 0.05, line)) * smoothstep(-0.2, 0.4, r.z + 0.3); }
`;

export const SCENE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uGrid;
uniform float uCellAspect;
out vec4 fragColor;
` + LIB + `
vec2 cellScale(){ return vec2(uGrid.y*0.5/uCellAspect, uGrid.y*0.5)/uZoom; }
vec4 rampOut(float d, float acc){ return vec4(clamp(d,0.0,1.0), clamp(acc,0.0,1.0), 0.0, 0.0); }
vec4 dirOut(float ang, float s, float acc){ return vec4(clamp(s,0.0,1.0), clamp(acc,0.0,1.0), fract(ang/PI), 0.5); }
vec4 glyphOut(float idx, float s, float acc){ return vec4(clamp(s,0.0,1.0), clamp(acc,0.0,1.0), (idx+0.5)/255.0, 1.0); }
vec4 scene(vec2 p, vec2 cell);
void main(){
  vec2 c = gl_FragCoord.xy;
  vec2 p = (c - uGrid*0.5) * vec2(uCellAspect, 1.0) / (uGrid.y*0.5) * uZoom;
  fragColor = scene(p, floor(c));
}
` + `
vec2 UV; // plate coords 0..1 (long axis first)
// Up to six plate modes ring at once. uModes[i] = (n, m, ±m, n); uAmp[i] = how hard mode i is ringing now.
uniform vec4 uModes[6];
uniform float uAmp[6];
uniform float uAgit;
float modeF(vec4 m, vec2 x, out vec2 g){
  float s = sign(m.z + 1e-4); vec2 a = vec2(m.x, m.y)*PI, b = vec2(abs(m.z), m.w)*PI;
  float c1x = cos(a.x*x.x), c1y = cos(a.y*x.y), c2x = cos(b.x*x.x), c2y = cos(b.y*x.y);
  g = vec2(-a.x*sin(a.x*x.x)*c1y, -a.y*c1x*sin(a.y*x.y)) + s*vec2(-b.x*sin(b.x*x.x)*c2y, -b.y*c2x*sin(b.y*x.y));
  return c1x*c1y + s*c2x*c2y;
}
vec4 scene(vec2 p, vec2 cell){
  float A = uAspect*uZoom, Z = uZoom;
  bool tall = A < Z;
  vec2 half_ = vec2(A, Z);
  vec2 cs = cellScale();
  float t = uTime;
  float agit = uAgit;

  // ---- warp the lookup point: fingertip push, strike ring, airborne jitter ----
  vec2 q = p;
  vec2 dm = p - uMouse; float rm = length(dm);
  float finger = uMouseOn*exp(-rm*rm/0.045);
  q = uMouse + dm*(1.0 - 0.35*finger);                       // lines bulge away from the fingertip
  float age = uClickAge; vec2 dc = p - uClickPos; float rc = length(dc);
  float ring = exp(-pow((rc - age*1.6)/0.16, 2.0))*exp(-age*1.4)*step(age, 6.0);
  q += (dc/max(rc, 1e-3))*ring*0.05;
  float air = clamp(agit, 0.0, 1.0)*0.9 + finger*0.6 + ring*0.8;
  vec3 nq = vec3(p*vec2(2.2, 2.6), t*0.9);
  q += vec2(snoise(nq), snoise(nq + 19.3))*0.035*air;

  // one square plate, centred right (lower half on phones); the figure continues softly beyond its edges
  float H = tall ? A*0.72 : Z*0.94;
  vec2 pc = tall ? vec2(0.0, -Z*0.44) : vec2(A - H*1.12, 0.0);
  vec2 x = (q - pc)/H*0.5 + 0.5;
  float outside = length(max(abs(p - pc) - H, 0.0));

  // Sand settles where the plate's time-averaged motion is smallest. Tones at different pitches ring
  // out of phase, so their mean square displacement adds: A^2 = sum a_i^2 * phi_i^2. One note leaves its
  // nodal lines; a chord leaves only the places that are quiet for every note at once.
  // Each mode is measured as a distance to its own nodal line in cells, so lines stay crisp at any size.
  float num = 0.0, den = 1e-6, sumA = 0.0;
  for (int i = 0; i < 6; i++) {
    float ai = uAmp[i];
    if (ai < 1e-3) continue;
    vec2 gi; float fi = modeF(uModes[i], x, gi);
    vec2 gp = gi*0.5/H;
    float di = abs(fi)/max(length(gp/cs), 1e-4);
    float w2 = ai*ai;
    num += w2*min(di*di, 400.0); den += w2; sumA += ai;
  }
  float dCells = sqrt(num/den);
  float voices = sumA*sumA/den;                               // effective number of notes ringing
  float a = clamp(air, 0.0, 1.0);
  float w = 1.5 + 1.6*a + 1.4*clamp(voices - 1.0, 0.0, 2.0);  // chords gather into wider dots; airborne sand spreads a little...
  float sand = exp(-dCells*dCells/w);
  float grain = hash12(cell);
  float keep = smoothstep(0.0, 0.25, (1.25 - a) - hash12(cell + 41.0)); // ...and most of it is in the air
  // solid core, grainy flanks
  float body = sand*max(smoothstep(0.55, 0.75, sand), smoothstep(grain*0.7 - 0.1, grain*0.7 + 0.1, sand*1.1))*keep;
  // loose grains: drifting in toward the lines, and thrown across the plate by a strike
  float h2 = hash12(cell + 7.7);
  float halo = step(0.9, h2)*exp(-dCells*dCells/14.0)*0.3;
  float tossed = step(1.0 - 0.12*a, h2)*a*0.45*(0.6 + 0.4*sin(grain*40.0 + t*3.0));
  float d = max(max(body, halo), tossed);

  // fingertip: the plate is damped under it, grains are thrown clear
  d *= 1.0 - 0.85*uMouseOn*exp(-rm*rm/0.012);
  float lip = uMouseOn*exp(-pow((rm - 0.13)/0.04, 2.0));
  d = max(d, lip*0.35*step(0.55, hash12(cell + 3.1)));

  // composition: hush behind the name and the small type at the edges
  float m = nameMask(p, 0.22);
  d *= 1.0 - 0.72*m;
  d *= 1.0 - 0.72*smoothstep(0.0, 1.3, outside);            // softer off the plate
  float ey = abs(p.y)/Z;
  d *= 1.0 - 0.5*smoothstep(0.78, 1.0, ey);

  // accent: the freshly forming lines and the strike ring glint blue
  float fresh = clamp(agit, 0.0, 1.0);
  float acc = clamp(body*fresh*0.9 + ring*sand*1.2 + lip*0.6, 0.0, 1.0)*(1.0 - 0.6*m);
  return rampOut(d, acc);
}`;

export const GLYPH_FRAG = `#version 300 es
precision highp float;
uniform sampler2D uField;
uniform sampler2D uAtlas;
uniform vec2 uCellPx;
uniform float uRampN;
uniform float uDir0;
uniform float uSlash;
uniform vec3 uInk;
uniform vec3 uAccent;
uniform float uBlend;
uniform vec2 uOpacity;
uniform float uReveal;
uniform float uGain;
out vec4 o;
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float glyph(float idx, ivec2 px){ return texelFetch(uAtlas, ivec2(int(idx)*int(uCellPx.x) + px.x, px.y), 0).r; }
void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 cell = floor(fc / uCellPx);
  vec2 local = fc - cell*uCellPx;
  ivec2 px = ivec2(int(local.x), int(uCellPx.y) - 1 - int(local.y));
  if (hash12(cell*1.37 + 3.1) > uReveal) { o = vec4(0.0); return; }
  vec4 f = texelFetch(uField, ivec2(cell), 0);
  int mode = int(f.a*2.0 + 0.5);
  float cov = 0.0, op = 0.0;
  if (mode == 0) {
    float x = clamp(f.r, 0.0, 1.0) * (uRampN - 1.0);
    float i0 = floor(x);
    float i1 = min(i0 + 1.0, uRampN - 1.0);
    float t = smoothstep(0.5 - uBlend, 0.5 + uBlend, x - i0);
    cov = mix(glyph(i0, px), glyph(i1, px), t);
    op = mix(uOpacity.x, uOpacity.y, f.r);
  } else if (mode == 1) {
    float deg = f.b*180.0; float S = uSlash; float x;
    if (deg < S) x = deg/S;
    else if (deg < 90.0) x = 1.0 + (deg - S)/(90.0 - S);
    else if (deg < 180.0 - S) x = 2.0 + (deg - 90.0)/(90.0 - S);
    else x = 3.0 + (deg - (180.0 - S))/S;
    float i0 = floor(x);
    float t = smoothstep(0.5 - uBlend, 0.5 + uBlend, x - i0);
    cov = mix(glyph(uDir0 + mod(i0, 4.0), px), glyph(uDir0 + mod(i0 + 1.0, 4.0), px), t);
    op = f.r * uOpacity.y;
  } else {
    cov = glyph(floor(f.b*255.0), px);
    op = f.r;
  }
  float a = clamp(cov*op*uGain, 0.0, 1.0);
  vec3 col = mix(uInk, uAccent, f.g);
  o = vec4(col*a, a);
}`;
