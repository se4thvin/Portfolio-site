import { GLYPH_FRAG, SCENE_FRAG, VERT } from "./shaders";

import { NOTES, SONG, SONG_TEMPO } from "./music";

export { NOTES, describe } from "./music";

/*
 * Plate: a Chladni plate written in sand glyphs behind the hero.
 * Every note drives the plate mode it is tuned to (see music.ts). Notes ring and decay like struck
 * metal; while several ring together, the sand shows their combined vibration. Sound and sand share
 * one envelope per voice, so what you see is what you hear.
 */

export type PlateOptions = {
  hero: HTMLElement;
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  headline: HTMLElement;
  smallDevice: boolean;
  motion: boolean;
  onNote?: (index: number) => void;
  /** the notes of the current figure: one note, or the chord played together */
  onChord?: (notes: number[]) => void;
  onSong?: (playing: boolean) => void;
  onReady?: () => void;
  onError?: () => void;
};

export type PlateHandle = {
  strike: (index: number, options?: { sound?: boolean; force?: number }) => void;
  noteOn: (index: number, options?: { sound?: boolean; force?: number }) => void;
  noteOff: (index: number) => void;
  runScale: (direction: 1 | -1) => void;
  toggleSong: () => void;
  setMotion: (motion: boolean) => void;
  resize: () => void;
  destroy: () => void;
};

const RAMP = " .·:;*%#";
const MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const INK = [0x23 / 255, 0x2a / 255, 0x26 / 255];
const ACCENT = [0x2d / 255, 0x4b / 255, 0xff / 255];

type Program = WebGLProgram & { u: (name: string) => WebGLUniformLocation | null };
type Voice = { note: number; on: number; off: number; peak: number; gain: GainNode | null; stopAt: number };

const RING = 0.73; // s: natural decay of a struck note (about 40 dB over 3.4 s)
const DAMP = 0.3; // s: decay once the key is let go
const CHORD_WINDOW = 0.12; // s: notes started this close together count as one chord
const now = () => performance.now() / 1000;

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
  const st = { note: 0, agit: 0, agitV: 0, voices: [] as Voice[], group: [0] as number[], groupAt: -1, held: new Map<string, Voice>() };
  const modeVec = (i: number) => [NOTES[i].n, NOTES[i].m, -NOTES[i].m, NOTES[i].n];
  const levelOf = (v: Voice, t: number) => {
    if (t < v.on) return 0;
    let l = v.peak * Math.exp(-(t - v.on) / RING);
    if (v.off >= 0 && t > v.off) l *= Math.exp(-(t - v.off) / DAMP);
    return l;
  };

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
    const small = options.smallDevice;
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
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
  let master: AudioNode | null = null;
  function voiceGain(freq: number, peak: number): GainNode | null {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audio) {
        audio = new Ctx();
        const comp = audio.createDynamicsCompressor();
        comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
        comp.connect(audio.destination);
        master = comp;
      }
      if (audio.state === "suspended") void audio.resume();
      const t0 = audio.currentTime, out = audio.createGain();
      out.gain.setValueAtTime(0, t0);
      out.gain.linearRampToValueAtTime(0.085 * peak, t0 + 0.012);
      out.gain.setTargetAtTime(0, t0 + 0.012, RING);
      out.connect(master!);
      // a struck metal bar: fundamental plus a few inharmonic partials
      for (const [h, g] of [[1, 1], [2, 0.16], [2.76, 0.08], [5.4, 0.025]]) {
        const o = audio.createOscillator(), gg = audio.createGain();
        o.type = "sine"; o.frequency.value = freq * h; gg.gain.value = g;
        o.connect(gg); gg.connect(out); o.start(t0); o.stop(t0 + 4);
      }
      return out;
    } catch { return null; /* audio is optional */ }
  }

  function noteOn(index: number, { sound = true, force = 5.5, key = "" } = {}) {
    const note = ((index % NOTES.length) + NOTES.length) % NOTES.length;
    const t = now();
    if (key && st.held.has(key)) return;
    // a new figure starts unless this note joins a chord that is still being played
    const anyHeld = st.held.size > 0;
    const chord = anyHeld || t - st.groupAt < CHORD_WINDOW;
    if (!chord) { st.group = []; }
    if (!st.group.includes(note)) st.group.push(note);
    st.groupAt = t;
    st.note = note;
    const peak = 0.35 + 0.65 * NOTES[note].response;
    const v: Voice = { note, on: t, off: -1, peak, gain: sound ? voiceGain(NOTES[note].freq, peak) : null, stopAt: t + 4 };
    st.voices.push(v);
    if (key) st.held.set(key, v);
    st.agitV += chord ? force * 0.45 : force;
    options.onNote?.(note);
    options.onChord?.([...st.group]);
    wake();
    return v;
  }
  function release(v: Voice | undefined) {
    if (!v || v.off >= 0) return;
    v.off = now();
    if (v.gain && audio) {
      const g = v.gain.gain, t0 = audio.currentTime;
      g.cancelScheduledValues(t0);
      g.setValueAtTime(0.085 * levelOf({ ...v, off: -1 }, v.off), t0);
      g.setTargetAtTime(0, t0, DAMP);
    }
  }
  function noteOff(index: number, key = "") {
    if (key) { release(st.held.get(key)); st.held.delete(key); return; }
    const k = `ui:${index}`;
    release(st.held.get(k)); st.held.delete(k);
  }
  function strike(index: number, { sound = true, force = 5.5, hold = 0.45 } = {}) {
    const v = noteOn(index, { sound, force });
    if (v) setTimeout(() => release(v), hold * 1000);
  }

  /* ---------- sequences: the scale and the song ---------- */
  let timers: ReturnType<typeof setTimeout>[] = [];
  let songPlaying = false;
  function stopSequence() {
    timers.forEach(clearTimeout); timers = [];
    if (songPlaying) { songPlaying = false; options.onSong?.(false); }
  }
  function runScale(direction: 1 | -1) {
    stopSequence();
    const seq = direction > 0 ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
    seq.forEach((n, k) => timers.push(setTimeout(() => strike(n, { force: 3.2, hold: 0.36 }), k * 420)));
  }
  function toggleSong() {
    if (songPlaying) { stopSequence(); return; }
    stopSequence();
    songPlaying = true; options.onSong?.(true);
    const beat = 60 / SONG_TEMPO;
    let last = 0;
    for (const ev of SONG) {
      timers.push(setTimeout(() => {
        const vs = ev.notes.map((n) => noteOn(n, { force: 1.4 }));
        timers.push(setTimeout(() => vs.forEach(release), ev.beats * beat * 900));
      }, ev.at * beat * 1000));
      last = Math.max(last, (ev.at + ev.beats) * beat);
    }
    timers.push(setTimeout(() => { songPlaying = false; options.onSong?.(false); }, last * 1000 + 600));
  }

  /* ---------- input ---------- */
  /* Touch and pen strike on a tap (lift without moving), so a swipe that starts on the plate just scrolls the page. */
  let tap: { id: number; x: number; y: number; t: number } | null = null;
  const TAP_SLOP = 10, TAP_MS = 600;
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "mouse") mouse.inside = true;
    else if (tap && tap.id === e.pointerId && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_SLOP) tap = null;
    if (e.pointerType === "mouse") [mouse.tx, mouse.ty] = clientToP(e.clientX, e.clientY);
  };
  const onLeave = (e: PointerEvent) => { if (e.pointerType === "mouse") mouse.inside = false; };
  const onDown = (e: PointerEvent) => {
    if ((e.target as Element).closest("a, button, [data-plate-ignore]")) return;
    if (e.pointerType !== "mouse") {
      tap = e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
      return;
    }
    hit(e.clientX, e.clientY, false);
  };
  function hit(clientX: number, clientY: number, touch: boolean) {
    [mouse.tx, mouse.ty] = clientToP(clientX, clientY);
    if (touch) { mouse.inside = true; mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.clickAge = 0; mouse.cx = mouse.tx; mouse.cy = mouse.ty;
    stopSequence();
    strike(st.note + 1);
    wake();
  }
  const onUp = (e: PointerEvent) => {
    if (e.pointerType === "mouse") return;
    const t = tap; tap = null;
    if (e.type === "pointerup" && t && t.id === e.pointerId && e.timeStamp - t.t < TAP_MS &&
        Math.hypot(e.clientX - t.x, e.clientY - t.y) <= TAP_SLOP) {
      hit(e.clientX, e.clientY, true);
      setTimeout(() => { mouse.inside = false; }, 250);
    } else mouse.inside = false;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest?.("input, textarea, select, [contenteditable]")) return;
    const heroRect = hero.getBoundingClientRect();
    if (heroRect.bottom < 80 || heroRect.top > window.innerHeight - 80) return; // only while the hero is on screen
    if (/^[1-8]$/.test(e.key)) { stopSequence(); noteOn(Number(e.key) - 1, { key: e.code || e.key }); }
    else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && target?.closest?.("[data-plate-keys]")) {
      e.preventDefault();
      strike(Math.max(0, Math.min(7, st.note + (e.key === "ArrowUp" ? 1 : -1))));
    }
  };
  const onKeyUp = (e: KeyboardEvent) => { if (st.held.has(e.code || e.key)) noteOff(-1, e.code || e.key); };
  const releaseAll = () => { st.held.forEach((v) => release(v)); st.held.clear(); };
  hero.addEventListener("pointermove", onMove, { passive: true });
  hero.addEventListener("pointerleave", onLeave);
  hero.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", releaseAll);

  /* ---------- per frame ---------- */
  function step(dt: number) {
    const k = 70, c = 2 * Math.sqrt(k) * 0.95;
    mouse.vx += ((mouse.tx - mouse.x) * k - mouse.vx * c) * dt; mouse.vy += ((mouse.ty - mouse.y) * k - mouse.vy * c) * dt;
    mouse.x += mouse.vx * dt; mouse.y += mouse.vy * dt;
    const target = mouse.inside ? 1 : 0;
    mouse.on += (target - mouse.on) * (1 - Math.exp(-dt * (target ? 5 : 1.6)));
    mouse.clickAge += dt;
    const Ka = 6, Ca = 2 * Math.sqrt(Ka) * 0.9;
    st.agitV += (-st.agit * Ka - st.agitV * Ca) * dt; st.agit += st.agitV * dt;
  }
  /* The six loudest voices go to the shader. If everything has faded, the last figure stays in the sand. */
  function amplitudes(): { modes: number[]; amps: number[] } {
    const t = now();
    st.voices = st.voices.filter((v) => t < v.stopAt && levelOf(v, t) > 1e-3);
    const perNote = new Map<number, number>();
    for (const v of st.voices) { const l = levelOf(v, t); perNote.set(v.note, Math.sqrt((perNote.get(v.note) ?? 0) ** 2 + l * l)); }
    const floor = 0.03;
    for (const n of st.group) perNote.set(n, Math.max(perNote.get(n) ?? 0, floor * (0.35 + 0.65 * NOTES[n].response)));
    const top = [...perNote.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    const modes: number[] = [], amps: number[] = [];
    for (let i = 0; i < 6; i++) {
      const e = top[i];
      modes.push(...(e ? modeVec(e[0]) : [1, 2, -2, 1]));
      amps.push(e ? e[1] : 0);
    }
    return { modes, amps };
  }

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
    const { modes, amps } = amplitudes();
    gl!.uniform4fv(u("uModes"), modes);
    gl!.uniform1fv(u("uAmp"), amps);
    gl!.uniform1f(u("uAgit"), Math.max(0, Math.min(1.2, st.agit)));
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
  let scrollingUntil = 0;
  let scrollTimer: ReturnType<typeof setTimeout> | undefined;
  const onScroll = () => {
    if (!options.smallDevice) return;
    scrollingUntil = performance.now() + 140;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(wake, 160);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  function frame(now: number) {
    S.raf = 0;
    if (S.destroyed || S.lost) return;
    if (readyFired && now < scrollingUntil) return; // resumed by the scroll timer once scrolling settles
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
    noteOn: (i, o) => { noteOn(i, { ...o, key: `ui:${i}` }); if (!S.motion) settleStill(); },
    noteOff: (i) => { noteOff(i); if (!S.motion) settleStill(); },
    runScale,
    toggleSong,
    setMotion(motion) { S.motion = motion; if (motion) wake(); else settleStill(); },
    resize,
    destroy() {
      S.destroyed = true;
      if (S.raf) cancelAnimationFrame(S.raf);
      stopSequence();
      io.disconnect(); ro.disconnect(); headlineRo.disconnect();
      clearTimeout(scrollTimer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      hero.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseAll);
      canvas.removeEventListener("webglcontextlost", onLost);
      void audio?.close().catch(() => undefined);
    },
  };
}
