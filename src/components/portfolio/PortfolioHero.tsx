"use client";

import dynamic from "next/dynamic";
import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AmbientAudio } from "./AmbientAudio";
import { TactileLink } from "./TactileLink";
import { useMediaQuery } from "./useMediaQuery";

import { SculpturePoster } from "./SculpturePoster";
import { DEFAULT_ORIENTATION, rotateOrientation, type Orientation } from "./scene/orientation";
import styles from "./PortfolioHero.module.css";

const SculptureCanvas = dynamic(() => import("./scene/SculptureCanvas"), {
  ssr: false,
  loading: () => null,
});


class SceneBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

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
  location,
  contactHref,
}: {
  name: string;
  location: string;
  contactHref: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [rotation, setRotation] = useState<Orientation>(DEFAULT_ORIENTATION);
  const currentRotation = useRef<Orientation>(DEFAULT_ORIENTATION);
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  const smallDevice = useMediaQuery("(max-width: 767px), (pointer: coarse)", true);
  const motion = !reducedMotion && (motionOverride ?? true);
  const showCanvas = mounted && !reducedMotion && !sceneFailed;
  const handleSceneRotation = useCallback((next: Orientation) => {
    currentRotation.current = next;
  }, []);
  const handleReady = useCallback(() => setSceneReady(true), []);
  const handleError = useCallback(() => {
    setRotation([...currentRotation.current]);
    setSceneFailed(true);
    setSceneReady(false);
  }, []);

  function changeRotation(next: Orientation) {
    currentRotation.current = next;
    setRotation(next);
  }

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (reducedMotion) {
      setSceneReady(false);
      setRotation([...currentRotation.current]);
    }
  }, [reducedMotion]);
  function handleRotationKey(event: KeyboardEvent<HTMLDivElement>) {
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (event.key === " ") {
      event.preventDefault();
      if (!reducedMotion && !sceneFailed) setMotionOverride(!motion);
    } else if (event.key === "Home") {
      event.preventDefault();
      changeRotation([...DEFAULT_ORIENTATION]);
    } else if (directions[event.key]) {
      event.preventDefault();
      const [x, y] = directions[event.key];
      changeRotation(rotateOrientation(currentRotation.current, x * Math.PI / 8, y * Math.PI / 8));
    }
  }

  return (
    <section className={styles.hero} id="home" aria-labelledby="hero-heading">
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

      <div className={styles.meta}>
        <p>Experience at Series and Apple.</p>
        <p className={styles.location}>Based in {location}.</p>
      </div>

      <div className={styles.composition}>
        <h1 id="hero-heading" className={styles.headline}>
          <span>{name}</span>
          <span>Full Stack / Product / ML</span>
        </h1>

        <div
          className={styles.sculpture}
          data-testid="sculpture-stage"
          data-state={showCanvas && sceneReady ? "live" : "poster"}
          data-failed={sceneFailed}
          data-motion={showCanvas && motion ? "running" : "stopped"}
          role="group"
          aria-label="Interactive ribbon"
          aria-describedby="ribbon-instructions"
          tabIndex={mounted ? 0 : -1}
          onKeyDown={handleRotationKey}
        >
          <div
            className={styles.poster}
            style={{ opacity: showCanvas && sceneReady ? 0 : 1 }}
            data-testid="sculpture-poster"
          >
            <SculpturePoster
              rotation={showCanvas && sceneReady ? DEFAULT_ORIENTATION : rotation}
            />
          </div>
          {showCanvas && (
            <div className={styles.canvas} style={{ opacity: sceneReady ? 1 : 0 }}>
              <SceneBoundary onError={handleError}>
                <SculptureCanvas
                  shape={0.5}
                  motion={motion}
                  quality={smallDevice ? "low" : "high"}
                  rotation={rotation}
                  onRotationChange={handleSceneRotation}
                  onReady={handleReady}
                  onError={handleError}
                />
              </SceneBoundary>
            </div>
          )}
        </div>

        <p id="ribbon-instructions" className={styles.srOnly}>
          Arrow keys change the view. Home restores the original angle. Space stops or starts movement.
        </p>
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
        <div className={styles.footerRight}>
          <AmbientAudio />
        </div>
      </footer>
    </section>
  );
}
