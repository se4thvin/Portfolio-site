"use client";

import Image from "next/image";
import { motion, useDragControls } from "framer-motion";
import { useEffect, useRef, useState, type RefObject } from "react";
import { ABOUT_PHOTOS, type AboutPhoto } from "@/data/about-photos";
import { useMediaQuery } from "./useMediaQuery";
import styles from "./AboutPhotos.module.css";

function PhotoCard({
  photo,
  index,
  bounds,
  front,
  lift,
  ready,
  reducedMotion,
}: {
  photo: AboutPhoto;
  index: number;
  bounds: RefObject<HTMLDivElement | null>;
  front: boolean;
  lift: () => void;
  ready: boolean;
  reducedMotion: boolean;
}) {
  const controls = useDragControls();
  const dragged = useRef(false);
  const [angle, setAngle] = useState(0);
  const [dragging, setDragging] = useState(false);

  return (
    <motion.button
      type="button"
      className={styles.card}
      data-photo={photo.id}
      data-placeholder={photo.src === null}
      data-raised={front}
      data-dragging={dragging}
      disabled={!ready}
      aria-label={photo.alt}
      aria-describedby="photo-keyboard-help"
      style={{
        left: `${photo.left}%`,
        top: `${photo.top}%`,
        width: `${photo.width}%`,
        zIndex: front ? 10 : ABOUT_PHOTOS.length - index,
      }}
      initial={false}
      animate={{
        rotate: photo.angle + (reducedMotion ? 0 : angle),
        scale: !reducedMotion && dragging ? 1.035 : 1,
      }}
      whileHover={reducedMotion ? undefined : { rotate: photo.angle * 0.6 + angle, scale: 1.025 }}
      whileTap={reducedMotion ? undefined : { scale: 1.01 }}
      transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 30, mass: 0.6 }}
      drag={!reducedMotion}
      dragControls={controls}
      dragListener={false}
      dragConstraints={bounds as RefObject<HTMLDivElement>}
      dragElastic={0}
      dragMomentum={false}
      dragSnapToOrigin
      onPointerDown={(event) => {
        dragged.current = false;
        if (!reducedMotion && event.pointerType === "mouse" && event.button === 0 && event.isPrimary) {
          controls.start(event);
        }
      }}
      onDragStart={() => {
        dragged.current = true;
        setDragging(true);
        lift();
      }}
      onDragEnd={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      onClick={(event) => {
        if (event.detail > 0 && dragged.current) {
          dragged.current = false;
          return;
        }
        lift();
        setAngle((previous) => previous === 0 ? 6 : 0);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          lift();
          setAngle((previous) => Math.max(-12, Math.min(12, previous + (event.key === "ArrowRight" ? 6 : -6))));
        } else if (event.key === "Home" || event.key === "Escape") {
          event.preventDefault();
          setAngle(0);
        }
      }}
    >
      <span className={styles.print}>
        {photo.src ? (
          <Image
            src={photo.src}
            alt=""
            width={438}
            height={438}
            sizes="(max-width: 767px) 55vw, 260px"
            className={styles.image}
            draggable={false}
          />
        ) : (
          <svg className={styles.emptyFrame} viewBox="0 0 40 40" fill="none" aria-hidden="true">
            <path d="M14 7H7v7m19-7h7v7M7 26v7h7m19-7v7h-7" />
          </svg>
        )}
      </span>
    </motion.button>
  );
}

export function AboutPhotos() {
  const bounds = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)", true);
  useEffect(() => setReady(true), []);

  return (
    <div
      ref={bounds}
      className={styles.collage}
      data-testid="about-photos"
      data-reduced-motion={reducedMotion}
      role="group"
      aria-label="Personal photo collection"
    >
      {ABOUT_PHOTOS.map((photo, index) => (
        <PhotoCard
          key={photo.id}
          photo={photo}
          index={index}
          bounds={bounds}
          front={front === photo.id}
          lift={() => setFront(photo.id)}
          ready={ready}
          reducedMotion={reducedMotion}
        />
      ))}
      <span id="photo-keyboard-help" className={styles.srOnly}>
        Enter lifts a photo. Left and right arrow keys adjust its angle. Home restores its angle.
      </span>
    </div>
  );
}
