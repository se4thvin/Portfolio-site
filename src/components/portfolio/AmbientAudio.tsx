"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./AmbientAudio.module.css";

const AUDIO_SOURCE = "/background-music.mp3";
const AMBIENT_GAIN = 0.1;
const SOUND_PREFERENCE_KEY = "portfolio-sound";
const MUTE_HINT_MS = 6500;
type Playback = "off" | "waiting" | "loading" | "playing" | "unavailable";

function soundEnabled() {
  try {
    return window.localStorage.getItem(SOUND_PREFERENCE_KEY) !== "off";
  } catch {
    return true;
  }
}

function rememberSound(enabled: boolean) {
  try {
    window.localStorage.setItem(SOUND_PREFERENCE_KEY, enabled ? "on" : "off");
  } catch {
    // Playback still works when storage is unavailable.
  }
}

export function AmbientAudio() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const toggleRef = useRef<() => void>(() => {});
  const [ready, setReady] = useState(false);
  const [playback, setPlayback] = useState<Playback>("off");
  const [showMuteHint, setShowMuteHint] = useState(false);
  const active = playback === "playing" || playback === "loading" || playback === "waiting";
  const label = playback === "waiting"
    ? "Disable automatic ambient sound"
    : playback === "loading"
      ? "Cancel ambient sound"
      : playback === "playing"
        ? "Mute ambient sound"
        : playback === "unavailable"
          ? "Retry ambient sound"
          : "Turn on ambient sound";

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let context: AudioContext | undefined;
    let source: MediaElementAudioSourceNode | undefined;
    let gain: GainNode | undefined;
    let disposed = false;
    let wanted = soundEnabled();
    let playing = false;
    let gesturePending = false;
    let listening = false;
    let hintShown = false;
    let hintTimer = 0;
    let startupTimer = 0;
    let requestId = 0;
    audio.src = AUDIO_SOURCE;
    function dismissHint() {
      window.clearTimeout(hintTimer);
      if (!disposed) setShowMuteHint(false);
    }

    function stopListening() {
      if (!listening) return;
      listening = false;
      document.removeEventListener("pointerup", onInteraction);
      document.removeEventListener("click", onInteraction);
      document.removeEventListener("keydown", onInteraction);
    }

    function waitForInteraction() {
      if (listening || !wanted || disposed) return;
      listening = true;
      document.addEventListener("pointerup", onInteraction, { passive: true });
      document.addEventListener("click", onInteraction);
      document.addEventListener("keydown", onInteraction);
    }

    function stop(next: Playback = "off") {
      requestId++;
      wanted = false;
      playing = false;
      gesturePending = false;
      window.clearTimeout(startupTimer);
      stopListening();
      dismissHint();
      if (context && gain) {
        gain.gain.cancelScheduledValues(0);
        gain.gain.value = 0;
      }
      audio!.pause();
      if (context && context.state !== "closed") void context.suspend().catch(() => {});
      if (!disposed) setPlayback(next);
    }
    async function start(fromInteraction = false) {
      if (disposed || document.hidden) {
        stop();
        return;
      }
      window.clearTimeout(startupTimer);
      const request = ++requestId;
      wanted = true;
      gesturePending = fromInteraction;
      setPlayback(fromInteraction ? "loading" : "waiting");
      waitForInteraction();
      try {
        if (!context) {
          context = new AudioContext();
          gain = context.createGain();
          gain.gain.value = 0;
          source = context.createMediaElementSource(audio!);
          source.connect(gain);
          gain.connect(context.destination);
          context.addEventListener("statechange", onContextStateChange);
        }
        if (audio!.error) audio!.load();
        const resumed = context.resume();
        if (fromInteraction) {
          // Both APIs must be called synchronously within the trusted gesture on mobile.
          await Promise.all([resumed, audio!.play()]);
        } else {
          // Do not advance the track silently while the browser blocks Web Audio.
          await resumed;
          if (disposed || request !== requestId) return;
          await audio!.play();
        }
        if (disposed || request !== requestId) return;
        if (document.hidden) {
          stop();
          return;
        }
        if (context.state !== "running") {
          setPlayback("waiting");
          return;
        }
        const now = context.currentTime;
        gain!.gain.cancelScheduledValues(now);
        gain!.gain.setValueAtTime(0, now);
        gain!.gain.linearRampToValueAtTime(AMBIENT_GAIN, now + 2);
        playing = true;
        stopListening();
        setPlayback("playing");
        if (!hintShown) {
          hintShown = true;
          setShowMuteHint(true);
          hintTimer = window.setTimeout(dismissHint, MUTE_HINT_MS);
        }
      } catch (error) {
        if (disposed || request !== requestId) return;
        if (error instanceof DOMException && error.name === "NotAllowedError") {
          audio!.pause();
          setPlayback("waiting");
        } else {
          stop("unavailable");
        }
      } finally {
        if (request === requestId) gesturePending = false;
      }
    }
    function onInteraction(event: Event) {
      if (!event.isTrusted || event.defaultPrevented || !wanted || playing || gesturePending) return;
      if (event.target instanceof Node && buttonRef.current?.contains(event.target)) return;
      if (event instanceof KeyboardEvent && (
        event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        ["Escape", "Shift", "Control", "Alt", "Meta"].includes(event.key)
      )) return;
      void start(true);
    }

    function onContextStateChange() {
      if (playing && context?.state !== "running") stop();
    }

    toggleRef.current = () => {
      rememberSound(!wanted);
      if (wanted) {
        stop();
      } else {
        void start(true);
      }
    };
    const onError = () => stop("unavailable");
    const onPause = () => {
      if (playing && audio.paused) stop();
    };
    const onVisibilityChange = () => {
      if (document.hidden) stop();
    };
    const onPageHide = () => stop();
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismissHint();
    };
    audio.addEventListener("error", onError);
    audio.addEventListener("pause", onPause);
    document.addEventListener("visibilitychange", onVisibilityChange);
    document.addEventListener("keydown", onEscape);
    window.addEventListener("pagehide", onPageHide);
    setReady(true);
    if (wanted) {
      setPlayback("waiting");
      waitForInteraction();
      // Defer resource creation past React's development effect replay.
      startupTimer = window.setTimeout(() => { void start(); }, 0);
    }

    return () => {
      disposed = true;
      toggleRef.current = () => {};
      stop();
      audio.removeEventListener("error", onError);
      audio.removeEventListener("pause", onPause);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("keydown", onEscape);
      window.removeEventListener("pagehide", onPageHide);
      context?.removeEventListener("statechange", onContextStateChange);
      source?.disconnect();
      gain?.disconnect();
      if (context && context.state !== "closed") void context.close().catch(() => {});
      audio.removeAttribute("src");
      audio.load();
    };
  }, []);

  return (
    <div className={styles.player} data-audio-player="" data-playback={playback}>
      <audio ref={audioRef} loop preload="none" aria-hidden="true" />
      {showMuteHint && (
        <p className={styles.hint} id="ambient-mute-hint" role="status">
          Prefer quiet? Mute here.
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3 3h5a3 3 0 0 1 3 3v7m-3-3 3 3 3-3" />
          </svg>
        </p>
      )}
      <button
        ref={buttonRef}
        type="button"
        className={styles.toggle}
        data-audio-toggle=""
        data-active={active}
        disabled={!ready}
        aria-label={label}
        aria-pressed={active}
        aria-describedby={showMuteHint ? "ambient-mute-hint" : undefined}
        title={playback === "waiting" ? "Music starts after your first interaction. Turn sound off here." : label}
        onClick={() => toggleRef.current()}
      >
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M3 8h3l4-4v12l-4-4H3V8Z" />
          {active ? <path d="M13 7c1.5 1.5 1.5 4.5 0 6m2-8c3 2.5 3 7.5 0 10" /> : <path d="m14 8 4 4m0-4-4 4" />}
        </svg>
        <span>{playback === "waiting" ? "Sound ready" : playback === "loading" ? "Starting sound" : playback === "playing" ? "Sound on" : "Sound off"}</span>
      </button>
      <span className={styles.status} role="status">
        {playback === "unavailable" ? "Sound is unavailable right now." : ""}
      </span>
    </div>
  );
}
