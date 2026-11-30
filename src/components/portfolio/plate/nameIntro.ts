/*
 * Particle name intro.
 * The name and subheading arrive as a folding ribbon of ink dots that streams in from beyond the left
 * edge. Each dot owns one sampled pixel of the real text and peels off the stream when the stream
 * carries it close to that pixel, so the type writes itself left to right in the direction of travel.
 * A soft "hardening" front follows the landings: wherever the dots have arrived, the real text is
 * unmasked and those dots fade, so each letter turns solid as it forms.
 * Motion is a function of time (no simulation state), so it looks the same at any frame rate.
 */

export type NameIntroHandle = { play: () => void; finish: () => void; destroy: () => void };

const VS = `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aAttr;
uniform vec2 uView; uniform float uSize;
out float vA; out float vB;
void main(){
  vec2 c = aPos / uView * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = uSize;
  vA = aAttr.x; vB = aAttr.y;
}`;
const FS = `#version 300 es
precision mediump float;
in float vA; in float vB; out vec4 o;
void main(){
  vec2 q = gl_PointCoord*2.0 - 1.0;
  float a = (1.0 - smoothstep(0.55, 1.0, dot(q, q))) * vA;
  vec3 ink = vec3(0.137, 0.165, 0.149), blue = vec3(0.176, 0.294, 1.0);
  o = vec4(mix(ink, blue, vB)*a, a);
}`;

const TRAVEL = 0.95; // seconds for one dot to peel off the stream onto its pixel
const BUCKET = 12; // px columns used to track the hardening front
const SOFT = 22; // px half-width of the hardening edge
const HARDEN_AT = 0.5; // fraction of a dot's flight after which its column may turn solid

const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export function createNameIntro({ hero, headline, canvas, onFinish }: {
  hero: HTMLElement;
  headline: HTMLElement;
  canvas: HTMLCanvasElement;
  onFinish: () => void;
}): NameIntroHandle | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "intro shader failed");
    return s;
  };
  const prog = gl.createProgram()!;
  try {
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  } catch (error) { console.error(error); return null; }
  const uView = gl.getUniformLocation(prog, "uView"), uSize = gl.getUniformLocation(prog, "uSize");
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const posBuf = gl.createBuffer(), attrBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, attrBuf); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);

  let N = 0, W = 0, H = 0, dpr = 1, step = 2, V = 600, bandY = 0, bandH = 100, maxT = 2, headLeft = 0;
  let tx = new Float32Array(0), ty = tx, sx = tx, sy = tx, delay = tx, seed = tx, blue = tx, pos = tx, attr = tx;
  let buckets = new Uint32Array(1), landed = new Uint32Array(1), front = -1e4;
  let t0 = 0, raf = 0, running = false, done = false;

  /* sample the real headline: draw every character at its exact DOM box */
  function sample() {
    const hr = hero.getBoundingClientRect();
    W = hr.width; H = hr.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    const small = W < 768;
    step = small ? 1.6 : 1.8;
    const off = document.createElement("canvas");
    const scale = 1 / step;
    off.width = Math.ceil(W * scale); off.height = Math.ceil(H * scale);
    const ctx = off.getContext("2d", { willReadFrequently: true })!;
    ctx.scale(scale, scale); ctx.fillStyle = "#000"; ctx.textBaseline = "alphabetic";
    const range = document.createRange();
    for (const span of Array.from(headline.children)) {
      const cs = getComputedStyle(span);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = ctx.measureText("H");
      const ascent = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.97;
      const descent = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.25;
      const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node as Text;
        for (let i = 0; i < text.length; i++) {
          const ch = text.data[i];
          if (ch === " ") continue;
          range.setStart(text, i); range.setEnd(text, i + 1);
          const r = range.getBoundingClientRect();
          if (!r.width) continue;
          ctx.fillText(ch, r.left - hr.left, r.top - hr.top + (r.height - (ascent + descent)) / 2 + ascent);
        }
      }
    }
    const data = ctx.getImageData(0, 0, off.width, off.height).data;
    const pts: number[] = [];
    for (let y = 0; y < off.height; y++) for (let x = 0; x < off.width; x++) {
      if (data[(y * off.width + x) * 4 + 3] > 110) pts.push((x + 0.5) * step + (hash(x * 7.3 + y) - 0.5) * 0.6, (y + 0.5) * step + (hash(y * 3.1 + x) - 0.5) * 0.6);
    }
    N = pts.length / 2;
    tx = new Float32Array(N); ty = new Float32Array(N); sx = new Float32Array(N); sy = new Float32Array(N);
    delay = new Float32Array(N); seed = new Float32Array(N); blue = new Float32Array(N);
    pos = new Float32Array(N * 2); attr = new Float32Array(N * 2);
    const hb = headline.getBoundingClientRect();
    headLeft = hb.left - hr.left;
    V = small ? W * 1.05 : Math.min(760, W * 0.53); // stream speed, px/s
    const lead = V * TRAVEL * 0.38; // distance covered while peeling off
    bandY = (hb.top + hb.bottom) / 2 - hr.top; bandH = hb.height * (small ? 0.75 : 0.95);
    const depth = small ? W * 0.7 : W * 0.42; // stream length behind the left edge
    maxT = 0;
    for (let i = 0; i < N; i++) {
      tx[i] = pts[i * 2]; ty[i] = pts[i * 2 + 1];
      sx[i] = -24 - Math.pow(hash(i * 1.37 + 0.1), 0.8) * depth;
      sy[i] = hash(i * 2.71 + 0.7) - 0.5;
      seed[i] = hash(i * 5.17 + 9.1) * 1000;
      delay[i] = Math.max(0, (tx[i] - lead - sx[i]) / V) + hash(i * 3.3) * 0.12;
      maxT = Math.max(maxT, delay[i]);
      blue[i] = hash(i * 8.8 + 2.0) < 0.07 ? 1 : 0;
    }
    const nb = Math.ceil(W / BUCKET) + 1;
    buckets = new Uint32Array(nb); landed = new Uint32Array(nb);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, posBuf); gl!.bufferData(gl!.ARRAY_BUFFER, pos.byteLength, gl!.DYNAMIC_DRAW);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, attrBuf); gl!.bufferData(gl!.ARRAY_BUFFER, attr.byteLength, gl!.DYNAMIC_DRAW);
  }

  const P0: [number, number] = [0, 0];
  function streamAt(i: number, T: number, out: [number, number]) {
    const x = sx[i] + V * T, s = seed[i];
    const fold = 0.55 + 0.45 * Math.sin(x * 0.0042 + s * 0.006 + T * 0.9);
    const centre = bandY + Math.sin(x * 0.0055 - T * 2.1) * bandH * 0.22 + Math.sin(x * 0.0021 + 1.3) * bandH * 0.12;
    out[0] = x + Math.sin(T * 1.9 + s) * 4;
    out[1] = centre + sy[i] * bandH * fold + Math.cos(T * 1.6 + s * 1.7) * 3;
  }

  function setFront(px: number) {
    headline.style.setProperty("--intro-a", `${(px - SOFT - headLeft).toFixed(1)}px`);
    headline.style.setProperty("--intro-b", `${(px + SOFT - headLeft).toFixed(1)}px`);
  }

  function frame(now: number) {
    raf = 0;
    if (!running) return;
    if (!t0) t0 = now;
    const T = (now - t0) / 1000;
    buckets.fill(0); landed.fill(0);
    for (let i = 0; i < N; i++) {
      const b = Math.min(buckets.length - 1, Math.max(0, (tx[i] / BUCKET) | 0));
      buckets[b]++;
      if (T >= delay[i] + TRAVEL * HARDEN_AT) landed[b]++;
    }
    let target = W;
    for (let b = 0; b < buckets.length; b++) if (buckets[b] && landed[b] < buckets[b] * 0.8) { target = b * BUCKET; break; }
    front = Math.max(front, front + (target - front) * 0.55);
    setFront(front);
    for (let i = 0; i < N; i++) {
      const tl = delay[i];
      let x: number, y: number, p = 0;
      if (T <= tl) { streamAt(i, T, P0); x = P0[0]; y = P0[1]; }
      else {
        streamAt(i, tl, P0);
        p = 1 - Math.pow(1 - Math.min(1, (T - tl) / TRAVEL), 3); // ease-out: leaves at stream speed, settles softly
        const cx = P0[0] + (V * TRAVEL) / 6, cy = P0[1]; // keeps the entry velocity continuous
        const a = 1 - p;
        x = a * a * P0[0] + 2 * a * p * cx + p * p * tx[i];
        y = a * a * P0[1] + 2 * a * p * cy + p * p * ty[i];
      }
      pos[i * 2] = x; pos[i * 2 + 1] = y;
      // Fade each dot smoothly as it lands inside the solid region, so none pops on or off over the type.
      const behind = Math.min(1, Math.max(0, (front - tx[i]) / (2 * SOFT) + 0.5));
      const settle = Math.min(1, Math.max(0, (p - 0.2) / 0.6));
      const hard = behind * settle * settle * (3 - 2 * settle);
      attr[i * 2] = (0.62 + 0.38 * p) * (1 - hard);
      attr[i * 2 + 1] = blue[i] * (1 - p) * 0.9;
    }
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.enable(gl!.BLEND); gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.useProgram(prog); gl!.bindVertexArray(vao);
    gl!.uniform2f(uView, W, H);
    gl!.uniform1f(uSize, Math.max(1.6, step * 1.2) * dpr);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, posBuf); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, pos);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, attrBuf); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, attr);
    gl!.drawArrays(gl!.POINTS, 0, N);
    // End only once every dot has landed and faded; clearing the canvas earlier makes stragglers blink out.
    if ((front >= W - 1 && T >= maxT + TRAVEL * 0.85) || T >= maxT + TRAVEL + 1.5) { finish(); return; }
    raf = requestAnimationFrame(frame);
  }

  function finish() {
    if (done && !running) return;
    running = false; done = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    headline.style.removeProperty("--intro-a"); headline.style.removeProperty("--intro-b");
    if (!gl!.isContextLost()) { gl!.clearColor(0, 0, 0, 0); gl!.clear(gl!.COLOR_BUFFER_BIT); }
    onFinish();
  }
  function play() {
    sample();
    setFront(-1e4);
    t0 = 0; front = -1e4; running = true; done = false;
    if (!raf) raf = requestAnimationFrame(frame);
  }
  const onVisibility = () => { if (document.hidden && running) finish(); };
  document.addEventListener("visibilitychange", onVisibility);
  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  const onResize = () => { if (!running) return; clearTimeout(resizeTimer); resizeTimer = setTimeout(sample, 120); };
  window.addEventListener("resize", onResize);

  return {
    play,
    finish,
    destroy() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      headline.style.removeProperty("--intro-a"); headline.style.removeProperty("--intro-b");
    },
  };
}
