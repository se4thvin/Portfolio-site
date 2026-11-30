"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import styles from "./MediaCarousel.module.css";

export type CarouselSlide = { key: string; label: string; content: React.ReactNode };

/* A swipeable strip built on native scroll snapping, so touch, trackpad and keyboard scrolling stay smooth. */
export function MediaCarousel({ name, slides }: { name: string; slides: CarouselSlide[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      setIndex(Math.max(0, Math.min(slides.length - 1, i)));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [slides.length]);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const next = (i + slides.length) % slides.length;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: next * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setIndex(next);
  }, [slides.length]);

  return (
    <div className={styles.carousel} data-project-media="" data-carousel="" role="region" aria-roledescription="carousel" aria-label={`${name} images`}>
      <div ref={track} className={styles.track} tabIndex={0} aria-live="polite">
        {slides.map((slide, i) => (
          <div key={slide.key} className={styles.slide} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}: ${slide.label}`} aria-hidden={i !== index} data-slide={slide.key}>
            {slide.content}
          </div>
        ))}
      </div>
      <button type="button" className={`${styles.arrow} ${styles.prev}`} onClick={() => go(index - 1)} aria-label="Previous image">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5 8 12l7 7" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      <button type="button" className={`${styles.arrow} ${styles.next}`} onClick={() => go(index + 1)} aria-label="Next image">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9 5 7 7-7 7" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
      <div className={styles.dots}>
        {slides.map((slide, i) => (
          <button key={slide.key} type="button" className={styles.dot} aria-label={`Show image ${i + 1}: ${slide.label}`} aria-current={i === index} onClick={() => go(i)} data-dot="" />
        ))}
      </div>
    </div>
  );
}
