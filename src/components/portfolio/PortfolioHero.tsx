"use client";

import { useEffect, useRef, useState } from "react";
import { TactileLink } from "./TactileLink";
import { useMediaQuery } from "./useMediaQuery";
import { createNameIntro } from "./plate/nameIntro";
import { createPlate, describe, NOTES, type PlateHandle } from "./plate/plateEngine";
import styles from "./PortfolioHero.module.css";

type IntroState = "pending" | "running" | "done";

/* The server renders the name hidden while the intro waits to start. CSS reveals it on its own at this
   point (see .hero[data-intro="pending"]), so the intro never starts after the name has appeared. */
const INTRO_DEADLINE_MS = 3200;

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {diagonal ? (
        <path d="M6 18 18 6M6 6h12v12" />
      ) : (
        <path d="m6 6 12 12M6 18h12V6" />
      )}
    </svg>
  );
}

export function PortfolioHero({
  name,
  contactHref,
}: {
  name: string;
  contactHref: string;
}) {
  const heroRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const plateRef = useRef<PlateHandle | null>(null);
  const [plateState, setPlateState] = useState<"off" | "live" | "failed">("off");
  const [intro, setIntro] = useState<IntroState>("pending");
  const [note, setNote] = useState(-1);
  const [chord, setChord] = useState<number[]>([]);
  const [song, setSong] = useState(false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", false);
  const smallDevice = useMediaQuery("(max-width: 767px), (pointer: coarse)", true);
  const motion = !reducedMotion;
  const motionRef = useRef(motion);
  motionRef.current = motion;

  /* The plate: a Chladni figure in sand glyphs, struck by the keys 1-8, clicks and taps. */
  useEffect(() => {
    const hero = heroRef.current, stage = stageRef.current, headline = headlineRef.current;
    if (!hero || !stage || !headline) return;
    // Canvases are made here rather than rendered, so the page without JavaScript carries none.
    const canvas = stage.appendChild(document.createElement("canvas"));
    let plate: PlateHandle | null = null;
    try {
      plate = createPlate({
        hero, stage, canvas, headline, smallDevice, motion: motionRef.current,
        onNote: setNote,
        onChord: setChord,
        onSong: setSong,
        onReady: () => setPlateState("live"),
        onError: () => { setPlateState("failed"); plateRef.current = null; },
      });
    } catch (error) {
      console.error(error);
    }
    if (!plate) { setPlateState("failed"); canvas.remove(); return; }
    plateRef.current = plate;
    // The plate's reaction plays as the page loads, silently, while the name streams in.
    if (motionRef.current) plate.strike(0, { sound: false, force: 4 });
    return () => { plate?.destroy(); plateRef.current = null; canvas.remove(); };
  }, [smallDevice]);

  useEffect(() => { plateRef.current?.setMotion(motion); }, [motion]);

  /* The name intro runs once per page load: the type is written by a stream of dots from the left. */
  useEffect(() => {
    const hero = heroRef.current, headline = headlineRef.current;
    if (!hero || !headline) return;
    // Skip it when motion is reduced, or when the page took so long to start that the name is already showing.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!motionRef.current || reduce || performance.now() > INTRO_DEADLINE_MS) { setIntro("done"); return; }
    let cancelled = false;
    let handle: ReturnType<typeof createNameIntro> = null;
    const canvas = document.createElement("canvas");
    canvas.className = styles.introCanvas;
    canvas.dataset.testid = "name-intro";
    canvas.setAttribute("aria-hidden", "true");
    hero.appendChild(canvas);
    const removeCanvas = () => canvas.remove();
    try {
      handle = createNameIntro({ hero, headline, canvas, onFinish: () => { removeCanvas(); if (!cancelled) setIntro("done"); } });
    } catch (error) {
      console.error(error);
    }
    if (!handle) { removeCanvas(); setIntro("done"); return; }
    const intro = handle;
    const fonts = document.fonts?.ready ?? Promise.resolve();
    let started = false;
    const timer = window.setTimeout(() => { if (!cancelled && !started) { cancelled = true; setIntro("done"); intro.destroy(); removeCanvas(); } }, 1800);
    void fonts.then(() => window.setTimeout(() => {
      if (cancelled || performance.now() > INTRO_DEADLINE_MS) { if (!cancelled) { setIntro("done"); removeCanvas(); } return; }
      started = true;
      window.clearTimeout(timer);
      setIntro("running");
      intro.play();
    }, 250));
    return () => { cancelled = true; window.clearTimeout(timer); intro.destroy(); removeCanvas(); };
  }, []);

  useEffect(() => {
    if (reducedMotion && intro !== "done") setIntro("done");
  }, [reducedMotion, intro]);

  const live = plateState === "live";

  return (
    <section
      ref={heroRef}
      className={styles.hero}
      id="home"
      aria-labelledby="hero-heading"
      data-intro={intro}
    >
      <div
        ref={stageRef}
        className={styles.plate}
        data-testid="plate-stage"
        data-state={plateState}
        aria-hidden="true"
      >
      </div>

      <header className={styles.header}>
        <a href="#home" className={styles.brand} aria-label={`${name} — home`}>
          <svg className={styles.monogram} viewBox="0 0 36 42" fill="none" aria-hidden="true">
            <path d="M9 33V10l18 23V10M17 4v34M5 24c2-7 9-9 16-9 6 0 9-4 9-9" />
          </svg>
          <span>{name}</span>
        </a>
        <nav className={styles.nav} aria-label="Main navigation">
          <a href="#projects">Work<span>01</span></a>
          <a href="#work" className={styles.extendedNav}>Experience<span>02</span></a>
          <a href="#about" className={styles.extendedNav}>About<span>03</span></a>
          <a href={contactHref} target="_blank" rel="noopener noreferrer" className={styles.contactLink}>
            Let&apos;s talk <Arrow diagonal />
          </a>
        </nav>
      </header>

      <div className={styles.composition}>
        <h1 id="hero-heading" ref={headlineRef} className={styles.headline}>
          <span>{name}</span>
          <span>ML / Product / Full Stack</span>
        </h1>
      </div>

      <div className={styles.lower}>
        <p className={styles.intro}>
          I take end-to-end ownership of systems and build products from 0 to 1.
        </p>

        <TactileLink href="#projects" className={styles.explore}>
          <span>View my work</span>
          <span className={styles.arrowCircle}><Arrow /></span>
        </TactileLink>
      </div>

      <footer className={styles.footer}>
        <div className={styles.chapter}>
          <svg viewBox="0 0 40 16" aria-hidden="true">
            {[2, 6, 10, 14, 18, 22, 26, 30, 34, 38].map((x, index) => (
              <path key={x} d={`M${x} ${index < 3 ? 1 : 4}v${index < 3 ? 14 : 8}`} />
            ))}
          </svg>
          <span>{name} / Portfolio</span>
        </div>
        <p className={styles.chord} aria-live="polite" data-testid="plate-chord" hidden={!live}>
          {chord.length ? describe(chord) : ""}
        </p>
        <div
          className={styles.keys}
          role="group"
          aria-label="Play the plate: keys 1 to 8 play a do to do scale; hold several to play a chord"
          data-plate-keys
          data-testid="plate-keys"
          data-note={note}
          hidden={!live}
        >
          {NOTES.map((n, index) => (
            <button
              key={n.name}
              type="button"
              className={styles.key}
              aria-label={`Play ${n.solfege} (${n.name})`}
              aria-pressed={chord.includes(index)}
              title={`${n.solfege} · ${n.name}`}
              // Held buttons sustain, so several fingers (or clicks with a key held) make a chord.
              onPointerDown={(event) => { if (event.button === 0) plateRef.current?.noteOn(index); }}
              onPointerUp={() => plateRef.current?.noteOff(index)}
              onPointerLeave={() => plateRef.current?.noteOff(index)}
              onPointerCancel={() => plateRef.current?.noteOff(index)}
              onClick={(event) => { if (event.detail === 0) plateRef.current?.strike(index); }}
            >
              {index + 1}
            </button>
          ))}
          <button type="button" className={styles.scale} aria-label="Play the scale up" onClick={() => plateRef.current?.runScale(1)}>▲</button>
          <button type="button" className={styles.scale} aria-label="Play the scale down" onClick={() => plateRef.current?.runScale(-1)}>▼</button>
          <button
            type="button"
            className={styles.song}
            aria-label={song ? "Stop the song" : "Play a short song on the plate"}
            aria-pressed={song}
            data-testid="plate-song"
            onClick={() => plateRef.current?.toggleSong()}
          >
            {song ? "■ stop" : "♪ song"}
          </button>
        </div>
      </footer>
    </section>
  );
}
