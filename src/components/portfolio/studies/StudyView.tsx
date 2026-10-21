"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { clamp, initialStudyOptions, STUDIES, type StudyKind, type StudyOptions } from "./model";
import { StudyPoster } from "./StudyPoster";
import type { mountStudy } from "./renderer";
import layout from "../PortfolioContent.module.css";
import styles from "./Studies.module.css";

function ControlIcon({ name }: { name: "pause" | "play" | "rotate" | "reset" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === "pause" && <path d="M8 6v12M16 6v12" />}
      {name === "play" && <path d="m9 5 10 7-10 7Z" />}
      {name === "reset" && <path d="M4.5 10a7.7 7.7 0 1 1 .3 5M4 4v6h6" />}
      {name === "rotate" && <><ellipse cx="12" cy="12" rx="9" ry="4" /><path d="m17 5 4 4-4 4M12 4v16" /></>}
    </svg>
  );
}

export function StudyView({ kind }: { kind: StudyKind }) {
  const study = STUDIES[kind];
  const id = useId();
  const [options, setOptions] = useState<StudyOptions>(() => initialStudyOptions(kind));
  const [hydrated, setHydrated] = useState(false);
  const [near, setNear] = useState(false);
  const [allowWebgl, setAllowWebgl] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const figure = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof mountStudy> | null>(null);
  const current = useRef(options);
  const pausedByUser = useRef(false);
  const resetRequested = useRef(false);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  const endDrag = useCallback(() => {
    const pointer = drag.current?.id;
    drag.current = null;
    if (stage.current) {
      delete stage.current.dataset.dragging;
      if (pointer !== undefined && stage.current.hasPointerCapture(pointer)) stage.current.releasePointerCapture(pointer);
    }
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => {
      setAllowWebgl(!media.matches);
      setOptions((previous) => ({ ...previous, motion: !media.matches && !pausedByUser.current }));
    };
    updatePreference();
    setHydrated(true);
    media.addEventListener("change", updatePreference);
    window.addEventListener("blur", endDrag);
    return () => {
      media.removeEventListener("change", updatePreference);
      window.removeEventListener("blur", endDrag);
      endDrag();
    };
  }, [endDrag]);

  useEffect(() => {
    const element = figure.current;
    if (!element) return;
    if (!("IntersectionObserver" in window)) {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: "240px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    current.current = options;
    scene.current?.update(options, resetRequested.current);
    resetRequested.current = false;
  }, [options]);

  useEffect(() => {
    setReady(false);
    const element = host.current;
    if (!element || !near || !allowWebgl || failed) return;
    let cancelled = false;
    let mounted: ReturnType<typeof mountStudy> | undefined;
    const fail = () => {
      if (cancelled) return;
      setReady(false);
      setFailed(true);
    };
    import("./renderer").then(({ mountStudy }) => {
      if (cancelled) return;
      mounted = mountStudy(element, kind, current.current, {
        onReady: () => { if (!cancelled) setReady(true); },
        onError: fail,
      });
      scene.current = mounted;
    }).catch(fail);
    return () => {
      cancelled = true;
      mounted?.dispose();
      scene.current = null;
    };
  }, [kind, near, allowWebgl, failed]);

  function toggleMotion() {
    if (failed) return;
    pausedByUser.current = options.motion;
    setAllowWebgl(true);
    setOptions((previous) => ({ ...previous, motion: !previous.motion }));
  }

  function reset() {
    endDrag();
    resetRequested.current = true;
    setOptions((previous) => ({ ...initialStudyOptions(kind), motion: previous.motion }));
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Home") {
      event.preventDefault();
      reset();
    } else if (event.key === " ") {
      event.preventDefault();
      toggleMotion();
    } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      const direction = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
      const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
      setOptions((previous) => ({
        ...previous,
        inspection: kind === "signal" && horizontal ? clamp(previous.inspection + direction * 0.04) : previous.inspection,
        yaw: kind !== "signal" && horizontal ? previous.yaw + direction * 0.16 : previous.yaw,
        pitch: !horizontal ? previous.pitch + direction * 0.16 : previous.pitch,
      }));
    }
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0 || !event.isPrimary || drag.current) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      return;
    }
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.dataset.dragging = "true";
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (kind === "signal" && bounds.width) {
      const inspection = clamp((event.clientX - bounds.left) / bounds.width);
      setOptions((previous) => ({ ...previous, inspection }));
    } else if (drag.current?.id === event.pointerId) {
      const factor = Math.PI * 2 / Math.max(280, bounds.width);
      const yaw = (event.clientX - drag.current.x) * factor;
      const pitch = (event.clientY - drag.current.y) * factor;
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      setOptions((previous) => ({ ...previous, yaw: previous.yaw + yaw, pitch: previous.pitch + pitch }));
    }
  }

  const motionLabel = failed ? `${study.name} animation unavailable` : `${options.motion ? "Pause" : "Play"} ${study.name} animation`;
  const inspection = Math.round(options.inspection * 100);

  return (
    <figure ref={figure} className={`${layout.study} ${styles.study} ${styles[kind] ?? ""}`} data-study={kind} data-state={ready ? "live" : "poster"} aria-labelledby={`${id}-title`}>
      <div className={styles.header}>
        <p id={`${id}-title`}><span>{study.number}</span>{study.title}</p>
        <div className={styles.actions}>
          <button type="button" disabled={!hydrated} aria-label={`Rotate ${study.name} view`} title="Rotate view" onClick={() => setOptions((previous) => ({ ...previous, yaw: previous.yaw + Math.PI / 6 }))}>
            <ControlIcon name="rotate" />
          </button>
          <button type="button" disabled={!hydrated} aria-label={`Reset ${study.name} view`} title="Reset view" onClick={reset}>
            <ControlIcon name="reset" />
          </button>
          <button type="button" disabled={!hydrated || failed} aria-label={motionLabel} title={motionLabel} aria-pressed={options.motion && !failed} onClick={toggleMotion}>
            <ControlIcon name={options.motion && !failed ? "pause" : "play"} />
          </button>
        </div>
      </div>
      <div
        ref={stage}
        className={styles.stage}
        role="group"
        aria-label={`${study.name} illustration`}
        aria-describedby={`${id}-help`}
        tabIndex={hydrated ? 0 : -1}
        onKeyDown={keyDown}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
      >
        {!ready && <div className={styles.poster}><StudyPoster kind={kind} options={options} /></div>}
        <div className={styles.canvas} data-ready={ready} ref={host} aria-hidden="true" />
        <span className={styles.hint} aria-hidden="true">{failed ? "Static illustration" : kind === "signal" ? "Move to explore" : "Drag to rotate"}</span>
      </div>
      <p id={`${id}-help`} className={styles.srOnly}>
        {kind === "signal" ? "Move the pointer or use the slider to inspect the illustrative signal. Left and right arrows change the sample." : "Drag with a mouse or use the arrow keys to rotate. A rotate button is also available."}
        {" "}Home resets the view. Space toggles motion. The controls below also work with touch.
      </p>
      <div className={styles.controls}>
        {kind === "signal" ? (
          <div className={styles.scrubber}>
            <label htmlFor={`${id}-sample`}>Inspect signal</label>
            <input id={`${id}-sample`} type="range" min="0" max="100" step="1" value={inspection} disabled={!hydrated} aria-valuetext={`${inspection}% through the illustrative signal`} onChange={(event) => setOptions((previous) => ({ ...previous, inspection: Number(event.target.value) / 100 }))} />
            <output htmlFor={`${id}-sample`}>{inspection}%</output>
          </div>
        ) : (
          <fieldset className={styles.segmented} disabled={!hydrated}>
            <legend className={styles.srOnly}>{study.name} options</legend>
            {study.choices.map((choice, index) => (
              <label key={choice}>
                <input type="radio" name={`${id}-selection`} value={index} checked={options.selection === index} onChange={() => setOptions((previous) => ({ ...previous, selection: index }))} />
                <span>{choice}</span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
      <figcaption className={styles.caption}>
        <span>{study.captions[options.selection] ?? study.captions[0]}</span>
        <span className={styles.note}>{study.note}</span>
      </figcaption>
    </figure>
  );
}
