import { GLYPH_FRAG, SCENE_FRAG, VERT } from "./shaders";

/*
 * Plate: a Chladni plate written in sand glyphs behind the hero.
 * Each solfège note (C4 → C5) has its own vibration mode; striking a note plays it and the sand
 * lifts, drifts and re-settles onto that mode's nodal lines. Three mode slots blend on critically
 * damped springs, so striking mid-morph never jumps.
 */

export type Note = { solfege: string; name: string; freq: number; mode: [number, number, number, number, number] };

export const NOTES: Note[] = [
  { solfege: "Do", name: "C4", freq: 261.63, mode: [2, 5, 5, 2, -1] },
  { solfege: "Re", name: "D4", freq: 293.66, mode: [3, 5, 5, 3, -1] },
  { solfege: "Mi", name: "E4", freq: 329.63, mode: [1, 6, 6, 1, -1] },
  { solfege: "Fa", name: "F4", freq: 349.23, mode: [2, 7, 7, 2, -1] },
  { solfege: "Sol", name: "G4", freq: 392.0, mode: [3, 7, 7, 3, -1] },
  { solfege: "La", name: "A4", freq: 440.0, mode: [4, 7, 7, 4, -1] },
  { solfege: "Ti", name: "B4", freq: 493.88, mode: [3, 8, 8, 3, -1] },
  { solfege: "Do′", name: "C5", freq: 523.25, mode: [4, 9, 9, 4, -1] },
];

export type PlateOptions = {
  hero: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  headline: HTMLElement;
  smallDevice: boolean;
  motion: boolean;
  onNote?: (index: number) => void;
  onReady?: () => void;
  onError?: () => void;
};

export type PlateHandle = {
  strike: (index: number, options?: { sound?: boolean; force?: number }) => void;
  runScale: (direction: 1 | -1) => void;
  setMotion: (motion: boolean) => void;
  resize: () => void;
  destroy: () => void;
};

const RAMP = " .·:;*%#";
const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const INK = [0x23 / 255, 0x2a / 255, 0x26 / 255];
const ACCENT = [0x2d / 255, 0x4b / 255, 0xff / 255];

type Program = WebGLProgram & { u: (name: string) => WebGLUniformLocation | null };
type Slot = { note: number; w: number; v: number; target: number };

export function createPlate(options: PlateOptions): PlateHandle | null {
  const { hero, stage, canvas, headline } = options;
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) || "shader compile failed");
    return shader;
  };
  const program = (fragment: string): Program => {
    const p = gl.createProgram()! as Program;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || "program link failed");
    const cache = new Map<string, WebGLUniformLocation | null>();
    p.u = (name) => { if (!cache.has(name)) cache.set(name, gl.getUniformLocation(p, name)); return cache.get(name)!; };
    return p;
  };

  let sceneProgram: Program, glyphProgram: Program;
  try {
    sceneProgram = program(SCENE_FRAG);
    glyphProgram = program(GLYPH_FRAG);
  } catch (error) {
    console.error(error);
    return null;
  }
  const vao = gl.createVertexArray();
  const fieldFbo = gl.createFramebuffer();
  const atlasTex = gl.createTexture();
  let fieldTex: WebGLTexture | null = null;

  const S = {
    dpr: 1, W: 0, H: 0, cols: 0, rows: 0, cw: 0, ch: 0, zoom: 1, rampN: RAMP.length, dir0: RAMP.length, slash: 60,
    clear: [0, 0, 0, 0] as number[], time: 0, motion: options.motion, visible: true, raf: 0, last: 0, atlasKey: "", destroyed: false, lost: false,
  };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, on: 0, inside: false, clickAge: 99, cx: 0, cy: 0 };
  const st = { note: 0, agit: 0, agitV: 0, slots: [] as Slot[] };
  const setSlot = (i: number, note: number, w: number) => { st.slots[i] = { note, w, v: 0, target: w }; };
  setSlot(0, 0, 1); setSlot(1, 1, 0); setSlot(2, 2, 0);

  /* ---------- glyph atlas (ramp sorted by measured ink coverage) ---------- */
  function buildAtlas(fontCss: number) {
    const key = [S.cw, S.ch, fontCss, S.dpr].join("|");
    if (key === S.atlasKey) return;
    S.atlasKey = key;
    const cw = S.cw, ch = S.ch, fontPx = fontCss * S.dpr;
    const c2 = document.createElement("canvas");
    const ctx = c2.getContext("2d", { willReadFrequently: true })!;
    const draw = (chars: string[]) => {
      c2.width = Math.max(1, chars.length * cw); c2.height = ch;
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, c2.width, c2.height);
      ctx.font = `400 ${fontPx}px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#fff";
      const capH = ctx.measureText("H").actualBoundingBoxAscent || fontPx * 0.73;
      const y = Math.round(ch / 2 + capH / 2);
      chars.forEach((g, i) => ctx.fillText(g, i * cw + cw / 2, y));
      return ctx.getImageData(0, 0, c2.width, c2.height).data;
    };
    const ramp = [...RAMP];
    const d0 = draw(ramp);
    const coverage = ramp.map((_, i) => { let s = 0; for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) s += d0[(y * c2.width + i * cw + x) * 4]; return s; });
    const sorted = ramp.map((g, i) => [g, coverage[i]] as const).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
    const all = [...sorted, "-", "/", "|", "\\"];
    const data = draw(all);
    const r8 = new Uint8Array(c2.width * ch);
    for (let i = 0; i < r8.length; i++) r8[i] = data[i * 4];
    gl!.bindTexture(gl!.TEXTURE_2D, atlasTex);
    gl!.pixelStorei(gl!.UNPACK_ALIGNMENT, 1);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.R8, c2.width, ch, 0, gl!.RED, gl!.UNSIGNED_BYTE, r8);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.NEAREST);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.NEAREST);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
    S.rampN = sorted.length; S.dir0 = sorted.length;
  }

  function clientToP(x: number, y: number): [number, number] {
    const r = stage.getBoundingClientRect();
    return [S.zoom * (x - r.left - r.width / 2) / (r.height / 2), S.zoom * (r.top + r.height / 2 - y) / (r.height / 2)];
  }

  function resize() {
    if (S.destroyed || S.lost) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const small = options.smallDevice;
    S.dpr = dpr; S.W = rect.width; S.H = rect.height;
    S.zoom = Math.max(1, 1.25 / (rect.width / rect.height));
    const fontCss = small ? 10 : 12;
    S.cw = Math.max(4, Math.round(fontCss * 0.6 * dpr));
    S.ch = Math.max(8, Math.round(fontCss * 1.22 * dpr));
    S.cols = Math.ceil((rect.width * dpr) / S.cw); S.rows = Math.ceil((rect.height * dpr) / S.ch);
    canvas.width = S.cols * S.cw; canvas.height = S.rows * S.ch;
    canvas.style.width = `${canvas.width / dpr}px`; canvas.style.height = `${canvas.height / dpr}px`;
    canvas.style.left = `${(rect.width - canvas.width / dpr) / 2}px`; canvas.style.top = `${(rect.height - canvas.height / dpr) / 2}px`;
    if (fieldTex) gl!.deleteTexture(fieldTex);
    fieldTex = gl!.createTexture();
    gl!.bindTexture(gl!.TEXTURE_2D, fieldTex);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA8, S.cols, S.rows, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.NEAREST);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.NEAREST);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fieldFbo);
    gl!.framebufferTexture2D(gl!.FRAMEBUFFER, gl!.COLOR_ATTACHMENT0, gl!.TEXTURE_2D, fieldTex, 0);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    buildAtlas(fontCss);
    updateClear();
  }

  /* The sand hushes behind the name; follow the name when web fonts or wrapping change its box. */
  function updateClear() {
    if (S.destroyed || S.lost || !S.W) return;
    const h = headline.getBoundingClientRect();
    const a = clientToP(h.left - 8, h.bottom + 8), b = clientToP(h.right + 8, h.top - 8);
    S.clear = [a[0], a[1], b[0], b[1]];
    if (!S.raf) draw();
  }

  /* ---------- audio: only ever started by a click, tap or key press ---------- */
  let audio: AudioContext | null = null;
  function playTone(freq: number) {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio = audio || new Ctx();
      if (audio.state === "suspended") void audio.resume();
      const t0 = audio.currentTime, out = audio.createGain();
      out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(0.085, t0 + 0.012); out.gain.exponentialRampToValueAtTime(0.0008, t0 + 3.4);
      out.connect(audio.destination);
      for (const [h, g] of [[1, 1], [2, 0.16], [2.76, 0.08], [5.4, 0.025]]) {
        const o = audio.createOscillator(), gg = audio.createGain();
        o.type = "sine"; o.frequency.value = freq * h; gg.gain.value = g;
        o.connect(gg); gg.connect(out); o.start(t0); o.stop(t0 + 3.5);
      }
    } catch { /* audio is optional */ }
  }

  function strike(index: number, { sound = true, force = 5.5 } = {}) {
    st.note = (index + NOTES.length) % NOTES.length;
    if (sound) playTone(NOTES[st.note].freq);
    let k = st.slots.findIndex((s) => s.note === st.note && s.w > 0.05);
    if (k < 0) {
      k = 0; for (let j = 1; j < 3; j++) if (st.slots[j].w < st.slots[k].w) k = j;
      setSlot(k, st.note, st.slots[k].w);
    }
    st.slots.forEach((s, j) => (s.target = j === k ? 1 : 0));
    st.agitV += force;
    options.onNote?.(st.note);
    wake();
  }
  let run: ReturnType<typeof setTimeout> | null = null;
  function runScale(direction: 1 | -1) {
    if (run) clearTimeout(run);
    const seq = direction > 0 ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
    let k = 0;
    const step = () => { strike(seq[k], { force: 3.2 }); k++; run = k < seq.length ? setTimeout(step, k === seq.length - 1 ? 520 : 420) : null; };
    step();
  }

  /* ---------- input ---------- */
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "mouse") mouse.inside = true;
    [mouse.tx, mouse.ty] = clientToP(e.clientX, e.clientY);
  };
  const onLeave = (e: PointerEvent) => { if (e.pointerType === "mouse") mouse.inside = false; };
  const onDown = (e: PointerEvent) => {
    if ((e.target as Element).closest("a, button, [data-plate-ignore]")) return;
    [mouse.tx, mouse.ty] = clientToP(e.clientX, e.clientY);
    if (e.pointerType !== "mouse") { mouse.inside = true; mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.clickAge = 0; mouse.cx = mouse.tx; mouse.cy = mouse.ty;
    strike(st.note + 1);
  };
  const onUp = (e: PointerEvent) => { if (e.pointerType !== "mouse") mouse.inside = false; };
  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest?.("input, textarea, select, [contenteditable]")) return;
    const heroRect = hero.getBoundingClientRect();
    if (heroRect.bottom < 80 || heroRect.top > window.innerHeight - 80) return; // only while the hero is on screen
    if (/^[1-8]$/.test(e.key)) { if (run) { clearTimeout(run); run = null; } strike(Number(e.key) - 1); }
    else if (e.key === "9") strike(7);
    else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && target?.closest?.("[data-plate-keys]")) {
      e.preventDefault();
      strike(Math.max(0, Math.min(7, st.note + (e.key === "ArrowUp" ? 1 : -1))));
    }
  };
  hero.addEventListener("pointermove", onMove, { passive: true });
  hero.addEventListener("pointerleave", onLeave);
  hero.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKey);

  /* ---------- per frame ---------- */
  function step(dt: number) {
    const k = 70, c = 2 * Math.sqrt(k) * 0.95;
    mouse.vx += ((mouse.tx - mouse.x) * k - mouse.vx * c) * dt; mouse.vy += ((mouse.ty - mouse.y) * k - mouse.vy * c) * dt;
    mouse.x += mouse.vx * dt; mouse.y += mouse.vy * dt;
    const target = mouse.inside ? 1 : 0;
    mouse.on += (target - mouse.on) * (1 - Math.exp(-dt * (target ? 5 : 1.6)));
    mouse.clickAge += dt;
    const K = 9, C = 2 * Math.sqrt(K);
    st.slots.forEach((s) => { s.v += ((s.target - s.w) * K - s.v * C) * dt; s.w += s.v * dt; });
    const Ka = 6, Ca = 2 * Math.sqrt(Ka) * 0.9;
    st.agitV += (-st.agit * Ka - st.agitV * Ca) * dt; st.agit += st.agitV * dt;
  }
  const slotVec = (s: Slot) => { const m = NOTES[s.note].mode; return [m[0], m[1], m[2] * m[4], m[3]]; };

  function draw() {
    if (S.lost || !fieldTex) return;
    gl!.bindVertexArray(vao);
    gl!.disable(gl!.BLEND);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, fieldFbo);
    gl!.viewport(0, 0, S.cols, S.rows);
    gl!.useProgram(sceneProgram);
    const u = sceneProgram.u;
    gl!.uniform1f(u("uTime"), S.time);
    gl!.uniform2f(u("uMouse"), mouse.x, mouse.y);
    gl!.uniform1f(u("uMouseOn"), mouse.on);
    gl!.uniform1f(u("uClickAge"), mouse.clickAge);
    gl!.uniform2f(u("uClickPos"), mouse.cx, mouse.cy);
    gl!.uniform4fv(u("uP0"), slotVec(st.slots[0]));
    gl!.uniform4fv(u("uP1"), slotVec(st.slots[1]));
    gl!.uniform4fv(u("uP2"), slotVec(st.slots[2]));
    gl!.uniform4fv(u("uP3"), [st.slots[0].w, st.slots[1].w, st.slots[2].w, Math.max(0, Math.min(1.2, st.agit))]);
    gl!.uniform4fv(u("uClear"), S.clear);
    gl!.uniform1f(u("uAspect"), S.W / Math.max(1, S.H));
    gl!.uniform1f(u("uZoom"), S.zoom);
    gl!.uniform1f(u("uMobile"), options.smallDevice ? 1 : 0);
    gl!.uniform2f(u("uGrid"), S.cols, S.rows);
    gl!.uniform1f(u("uCellAspect"), S.cw / S.ch);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);

    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.useProgram(glyphProgram);
    gl!.activeTexture(gl!.TEXTURE0); gl!.bindTexture(gl!.TEXTURE_2D, fieldTex);
    gl!.activeTexture(gl!.TEXTURE1); gl!.bindTexture(gl!.TEXTURE_2D, atlasTex);
    const g = glyphProgram.u;
    gl!.uniform1i(g("uField"), 0); gl!.uniform1i(g("uAtlas"), 1);
    gl!.uniform2f(g("uCellPx"), S.cw, S.ch);
    gl!.uniform1f(g("uRampN"), S.rampN); gl!.uniform1f(g("uDir0"), S.dir0); gl!.uniform1f(g("uSlash"), S.slash);
    gl!.uniform3fv(g("uInk"), INK); gl!.uniform3fv(g("uAccent"), ACCENT);
    gl!.uniform1f(g("uBlend"), 0.2);
    gl!.uniform2f(g("uOpacity"), 0.32, 0.86);
    gl!.uniform1f(g("uReveal"), 1);
    gl!.uniform1f(g("uGain"), options.smallDevice ? 0.85 : 1);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  let readyFired = false;
  function frame(now: number) {
    S.raf = 0;
    if (S.destroyed || S.lost) return;
    const dt = Math.min(0.05, S.last ? (now - S.last) / 1000 : 1 / 60);
    S.last = now;
    S.time += dt;
    step(dt);
    draw();
    if (!readyFired) { readyFired = true; options.onReady?.(); }
    if (shouldRun()) S.raf = requestAnimationFrame(frame);
  }
  const shouldRun = () => S.motion && S.visible && !document.hidden && !S.destroyed && !S.lost;
  function wake() {
    if (S.raf || S.destroyed || S.lost) return;
    if (shouldRun()) { S.last = 0; S.raf = requestAnimationFrame(frame); }
    else { step(0); draw(); }
  }
  // Without motion, a strike still needs a few frames to show the new figure; settle it immediately instead.
  function settleStill() {
    st.slots.forEach((s) => { s.w = s.target; s.v = 0; });
    st.agit = 0; st.agitV = 0;
    draw();
    if (!readyFired) { readyFired = true; options.onReady?.(); }
  }

  const io = new IntersectionObserver((entries) => { S.visible = entries[0].isIntersecting; if (S.visible) wake(); }, { threshold: 0.02 });
  io.observe(hero);
  const onVisibility = () => { if (!document.hidden) wake(); };
  document.addEventListener("visibilitychange", onVisibility);
  const ro = new ResizeObserver(() => resize());
  ro.observe(stage);
  const headlineRo = new ResizeObserver(() => updateClear());
  headlineRo.observe(headline);
  const onLost = (e: Event) => { e.preventDefault(); S.lost = true; if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; options.onError?.(); };
  canvas.addEventListener("webglcontextlost", onLost);

  resize();
  if (S.motion) wake(); else settleStill();

  return {
    strike: (i, o) => { strike(i, o); if (!S.motion) settleStill(); },
    runScale,
    setMotion(motion) { S.motion = motion; if (motion) wake(); else settleStill(); },
    resize,
    destroy() {
      S.destroyed = true;
      if (S.raf) cancelAnimationFrame(S.raf);
      if (run) clearTimeout(run);
      io.disconnect(); ro.disconnect(); headlineRo.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      hero.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("webglcontextlost", onLost);
      void audio?.close().catch(() => undefined);
    },
  };
}
