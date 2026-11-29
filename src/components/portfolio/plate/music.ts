/*
 * The music behind the plate.
 *
 * Physics. A square plate that is free at its edges vibrates in standing-wave modes. In the classic
 * Ritz/Chladni approximation each mode is
 *   phi(x, y) = cos(n·pi·x)·cos(m·pi·y) − cos(m·pi·x)·cos(n·pi·y)      (0 ≤ x, y ≤ 1)
 * and its resonant frequency grows with n² + m² (bending waves: frequency ∝ wavenumber²).
 * A tone drives the plate hardest in the mode whose resonance is closest to it, and sand collects on
 * that mode's nodal lines, where phi = 0. So the plate below is "tuned": its mode (2, 5), with
 * n² + m² = 29, rings at middle C, and every other note picks the nearest unused mode by that law.
 * How far a note sits from its mode's exact resonance sets how strongly it rings (a damped resonator).
 */

export type Note = {
  solfege: string;
  name: string;
  freq: number;
  /** plate mode (n, m) and its own resonant frequency on this plate */
  n: number;
  m: number;
  modeFreq: number;
  /** response of the mode to this tone, 0..1 (1 when exactly at resonance) */
  response: number;
};

const SCALE: [string, string, number][] = [
  ["Do", "C4", 261.63], ["Re", "D4", 293.66], ["Mi", "E4", 329.63], ["Fa", "F4", 349.23],
  ["Sol", "G4", 392.0], ["La", "A4", 440.0], ["Ti", "B4", 493.88], ["Do′", "C5", 523.25],
];

const BASE_FREQ = 261.63; // C4 …
const BASE_K = 29; // … rings mode (2, 5): 2² + 5² = 29
const Q = 18; // resonance sharpness of a thin metal plate with sand on it (deliberately broad)

function tune(): Note[] {
  const modes: [number, number][] = [];
  for (let n = 0; n <= 9; n++) for (let m = n + 1; m <= 9; m++) modes.push([n, m]);
  const used = new Set<string>();
  return SCALE.map(([solfege, name, freq]) => {
    const target = (BASE_K * freq) / BASE_FREQ;
    let best: [number, number] = [2, 5];
    let bestErr = Infinity;
    for (const [n, m] of modes) {
      if (used.has(`${n},${m}`)) continue;
      const err = Math.abs(Math.log((n * n + m * m) / target));
      if (err < bestErr) { bestErr = err; best = [n, m]; }
    }
    used.add(`${best[0]},${best[1]}`);
    const modeFreq = (BASE_FREQ * (best[0] ** 2 + best[1] ** 2)) / BASE_K;
    const r = freq / modeFreq;
    // amplitude of a damped, driven oscillator relative to its peak
    const response = 1 / Math.sqrt(1 + Q * Q * (r - 1 / r) ** 2);
    return { solfege, name, freq, n: best[0], m: best[1], modeFreq, response };
  });
}

export const NOTES: Note[] = tune();

/* ---------- naming what is sounding ---------- */
const INTERVALS = [
  "unison", "minor second", "major second", "minor third", "major third", "perfect fourth", "tritone",
  "perfect fifth", "minor sixth", "major sixth", "minor seventh", "major seventh", "octave",
];
const PITCH = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const semis = (i: number) => Math.round(12 * Math.log2(NOTES[i].freq / NOTES[0].freq));

/** A short name for a set of scale notes: the interval for two, the triad or seventh chord for more. */
export function describe(notes: number[]): string {
  const sorted = [...new Set(notes)].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  const letters = sorted.map((i) => NOTES[i].name.replace(/\d/, "")).join(" ");
  if (sorted.length === 1) return `${NOTES[sorted[0]].solfege} · ${NOTES[sorted[0]].name}`;
  if (sorted.length === 2) return `${letters} · ${INTERVALS[semis(sorted[1]) - semis(sorted[0])]}`;
  const classes = [...new Set(sorted.map((i) => semis(i) % 12))];
  const shapes: [number[], string][] = [
    [[0, 4, 7], "major"], [[0, 3, 7], "minor"], [[0, 3, 6], "diminished"], [[0, 4, 8], "augmented"],
    [[0, 5, 7], "sus4"], [[0, 2, 7], "sus2"], [[0, 4, 7, 11], "major 7"], [[0, 3, 7, 10], "minor 7"],
    [[0, 4, 7, 10], "7"], [[0, 3, 6, 10], "half-diminished 7"],
  ];
  for (const root of classes) {
    const set = classes.map((c) => (c - root + 12) % 12).sort((a, b) => a - b);
    for (const [shape, label] of shapes) {
      if (shape.length === set.length && shape.every((v, i) => v === set[i])) return `${letters} · ${PITCH[root]} ${label}`;
    }
  }
  if (classes.length === 2) return `${letters} · octave and ${INTERVALS[(classes[1] - classes[0] + 12) % 12]}`;
  return `${letters} · cluster`;
}

/* ---------- a short original tune for the plate ----------
 * "Sand Study": I – vi – IV – V in C, a chord on each downbeat with a small melody over it, so the
 * figures alternate between single-note lines and chord dot-fields. Beats are quarter notes. */
export type SongEvent = { at: number; notes: number[]; beats: number };

const BAR: [number[], number][][] = [
  [[[0, 2, 4], 1], [[7], 0.5], [[6], 0.5], [[4], 1], [[2], 1]],
  [[[5, 0, 2], 1], [[7], 0.5], [[5], 0.5], [[4], 1], [[2], 1]],
  [[[3, 5, 7], 1], [[5], 0.5], [[4], 0.5], [[3], 1], [[5], 1]],
  [[[4, 6, 1], 1.5], [[3], 0.5], [[2], 1], [[1], 1]],
  [[[0, 2, 4], 1], [[4], 0.5], [[5], 0.5], [[6], 0.5], [[7], 0.5], [[4, 7], 1]],
  [[[3, 5, 7], 1], [[1, 4, 6], 1], [[0, 4, 7], 2]],
];

export const SONG_TEMPO = 92; // beats per minute

export const SONG: SongEvent[] = (() => {
  const out: SongEvent[] = [];
  let at = 0;
  for (const bar of BAR) for (const [notes, beats] of bar) { out.push({ at, notes, beats }); at += beats; }
  return out;
})();
