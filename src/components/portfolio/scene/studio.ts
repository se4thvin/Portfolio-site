import {
  ACESFilmicToneMapping,
  AmbientLight,
  DirectionalLight,
  Group,
  InstancedMesh,
  OrthographicCamera,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createFilaments, type SculptureQuality } from "./filaments";
import { shapeAtTime } from "./evolution";
import { advanceInertia, limitVelocity, RIBBON_INERTIA, type AngularVelocity } from "./inertia";
import {
  normalizeSpacing,
  SCULPTURE_FRAME,
  type FilamentSpacing,
} from "./surface";
import {
  DEFAULT_ORIENTATION,
  fitOrientation,
  normalizeOrientation,
  rotateOrientation,
  surfaceEnvelope,
  type Orientation,
} from "./orientation";

export type SceneOptions = {
  shape: number;
  motion: boolean;
  quality: SculptureQuality;
  spacing?: FilamentSpacing;
  rotation?: Orientation;
};

type SceneCallbacks = {
  onReady: () => void;
  onError: () => void;
  onRotationChange: (rotation: Orientation) => void;
};

function normalizeOptions(
  options: SceneOptions,
  previousSpacing: FilamentSpacing = [0, 0, 0],
  previousRotation: Orientation = DEFAULT_ORIENTATION,
) {
  return {
    ...options,
    shape: Number.isFinite(options.shape)
      ? Math.max(0, Math.min(1, options.shape))
      : 0.5,
    spacing: normalizeSpacing(options.spacing ?? previousSpacing),
    rotation: normalizeOrientation(options.rotation ?? previousRotation),
  };
}

function createEnvironment(
  renderer: WebGLRenderer,
  quality: SculptureQuality,
) {
  const room = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  try {
    return pmrem.fromScene(room, 0.035, 0.1, 100, {
      size: quality === "high" ? 256 : 128,
    });
  } finally {
    room.traverse((object) => {
      if (object instanceof InstancedMesh) object.dispose();
    });
    room.dispose();
    pmrem.dispose();
  }
}


export function mountSculpture(
  host: HTMLDivElement,
  initialOptions: SceneOptions,
  callbacks: SceneCallbacks,
) {
  let options = normalizeOptions(initialOptions);
  let rotationInput = initialOptions.rotation;
  let angularVelocity: AngularVelocity = [0, 0];
  let disposed = false;
  let failed = false;
  let contextLost = false;
  let ready = false;
  let errorReported = false;
  let frame = 0;
  let lastRender = 0;
  let elapsed = 0;
  let invalidated = true;
  let width = 0;
  let height = 0;
  let currentShape = options.shape;
  let envelopeShape = currentShape;
  let envelopeSpacing: FilamentSpacing = [...options.spacing];
  let envelope = surfaceEnvelope(currentShape, envelopeSpacing);
  let ambientHorizontal = 0;
  let ambientVertical = 0;
  let ambientRoll = 0;
  let renderer: WebGLRenderer | undefined;
  let environment: WebGLRenderTarget | undefined;
  let filaments: ReturnType<typeof createFilaments> | undefined;
  let drag: {
    pointerId: number;
    x: number;
    y: number;
    time: number;
  } | null = null;
  const cleanup: (() => void)[] = [];
  const scene = new Scene();
  const root = new Group();
  const camera = new OrthographicCamera(-3, 3, 2.6, -2.6, 0.1, 30);
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.pointerEvents = "none";
  const previousCursor = host.style.cursor;
  host.style.cursor = "grab";
  host.dataset.inertia = "idle";
  const initialBounds = host.getBoundingClientRect();
  let intersecting =
    initialBounds.bottom > 0 &&
    initialBounds.top < window.innerHeight &&
    initialBounds.right > 0 &&
    initialBounds.left < window.innerWidth;

  function stop() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    lastRender = 0;
  }
  function clearMomentum() {
    angularVelocity = [0, 0];
    host.dataset.inertia = "idle";
  }

  function canRender() {
    return (
      !disposed &&
      !failed &&
      !contextLost &&
      intersecting &&
      !document.hidden &&
      width > 0 &&
      height > 0
    );
  }

  function schedule() {
    if (!frame && canRender()) frame = window.requestAnimationFrame(render);
  }

  function reportError() {
    ready = false;
    canvas.style.visibility = "hidden";
    if (!errorReported && !disposed) {
      errorReported = true;
      callbacks.onError();
    }
  }

  function fail() {
    if (disposed || failed) return;
    failed = true;
    stop();
    reportError();
    // Shader errors can be reported from inside renderer.render(). Release
    // resources after its stack unwinds, never in the middle of a draw call.
    queueMicrotask(dispose);
  }

  function render(now: number) {
    frame = 0;
    if (!canRender() || !renderer || !filaments) return;
    const interval = options.quality === "low" ? 1000 / 30 : 1000 / 60;
    if (
      options.motion &&
      !invalidated &&
      lastRender &&
      now - lastRender < interval - 1
    ) {
      schedule();
      return;
    }
    const delta = lastRender
      ? Math.min((now - lastRender) / 1000, 0.064)
      : 0;
    lastRender = now;
    if (options.motion) {
      elapsed += delta;
      currentShape = shapeAtTime(elapsed, options.shape);
      ambientHorizontal = Math.sin(elapsed * 0.51) * 0.08;
      ambientVertical = Math.sin(elapsed * 0.63) * 0.035;
      ambientRoll = Math.sin(elapsed * 0.45) * 0.012;
      if (!drag && Math.hypot(...angularVelocity) > 0) {
        const next = advanceInertia(angularVelocity, delta);
        angularVelocity = next.velocity;
        options.rotation = rotateOrientation(options.rotation, ...next.angle);
        callbacks.onRotationChange([...options.rotation]);
        if (Math.hypot(...angularVelocity) === 0) host.dataset.inertia = "idle";
      }
    }
    if (
      envelopeShape !== currentShape ||
      envelopeSpacing.some((value, index) => value !== options.spacing[index])
    ) {
      envelopeShape = currentShape;
      envelopeSpacing = [...options.spacing];
      envelope = surfaceEnvelope(currentShape, envelopeSpacing);
    }
    const rotation = rotateOrientation(options.rotation, ambientHorizontal, ambientVertical, ambientRoll);
    root.quaternion.fromArray(rotation);
    root.scale.setScalar(fitOrientation(envelope, rotation));
    filaments.setShape(currentShape);
    try {
      renderer.render(scene, camera);
    } catch {
      fail();
      return;
    }
    invalidated = false;
    if (!ready && !failed && !contextLost && !disposed) {
      ready = true;
      errorReported = false;
      canvas.style.visibility = "";
      callbacks.onReady();
    }
    if (options.motion) schedule();
  }

  function syncActivity() {
    if (canRender()) {
      invalidated = true;
      schedule();
    } else {
      stop();
      if (document.hidden || !intersecting) endDrag();
    }
  }

  function resize() {
    if (disposed || !renderer) return;
    width = host.clientWidth;
    height = host.clientHeight;
    if (width > 0 && height > 0 && !contextLost) {
      const ratio = width / height;
      const viewHeight = Math.max(SCULPTURE_FRAME.height, SCULPTURE_FRAME.width / ratio);
      camera.left = (-viewHeight * ratio) / 2;
      camera.right = (viewHeight * ratio) / 2;
      camera.top = viewHeight / 2;
      camera.bottom = -viewHeight / 2;
      camera.updateProjectionMatrix();
      const dprCap = options.quality === "high" ? 2 : 1.5;
      const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      filaments?.setPixelWorld(viewHeight / (height * dpr));
    }
    syncActivity();
  }

  function onPointerMove(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const sensitivity = Math.PI * 2 / Math.max(240, Math.min(width, height));
    const dx = (event.clientX - drag.x) * sensitivity;
    const dy = (event.clientY - drag.y) * sensitivity;
    const seconds = Math.max(0.008, (event.timeStamp - drag.time) / 1000);
    const measured = limitVelocity([dx / seconds, dy / seconds]);
    const blend = 1 - Math.exp(-22 * seconds);
    angularVelocity = limitVelocity([
      angularVelocity[0] + (measured[0] - angularVelocity[0]) * blend,
      angularVelocity[1] + (measured[1] - angularVelocity[1]) * blend,
    ]);
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.time = event.timeStamp;
    options.rotation = rotateOrientation(options.rotation, dx, dy);
    invalidated = true;
    schedule();
    callbacks.onRotationChange([...options.rotation]);
  }

  function onPointerDown(event: PointerEvent) {
    if (
      disposed ||
      failed ||
      contextLost ||
      event.pointerType !== "mouse" ||
      event.button !== 0 ||
      !event.isPrimary ||
      drag
    ) {
      return;
    }
    const bounds = host.getBoundingClientRect();
    if (!bounds.width || !height) return;
    try {
      host.setPointerCapture(event.pointerId);
    } catch {
      return;
    }
    event.preventDefault();
    clearMomentum();
    drag = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
    };
    host.style.cursor = "grabbing";
  }

  function endDrag(coast = false) {
    const pointerId = drag?.pointerId;
    drag = null;
    if (!coast) clearMomentum();
    host.style.cursor = "grab";
    if (pointerId !== undefined && host.hasPointerCapture(pointerId)) {
      host.releasePointerCapture(pointerId);
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const coast = event.type === "pointerup"
      && options.motion
      && event.timeStamp - drag.time < 120
      && Math.hypot(...angularVelocity) > RIBBON_INERTIA.stopSpeed;
    endDrag(coast);
    if (coast) {
      host.dataset.inertia = "coasting";
      schedule();
    }
  }

  function onLostPointerCapture() {
    if (drag) endDrag();
  }

  function onContextLost(event: Event) {
    event.preventDefault();
    contextLost = true;
    stop();
    endDrag();
    reportError();
  }

  function onContextRestored() {
    if (disposed || failed || !renderer) return;
    try {
      // Render-target contents do not survive context loss; regenerate the
      // local studio rather than restoring to a black metallic material.
      environment?.dispose();
      environment = createEnvironment(renderer, options.quality);
      scene.environment = environment.texture;
      contextLost = false;
      resize();
    } catch {
      fail();
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    endDrag();
    host.style.cursor = previousCursor;
    cleanup.reverse().forEach((release) => release());
    filaments?.dispose();
    environment?.dispose();
    scene.environment = null;
    scene.clear();
    renderer?.renderLists.dispose();
    renderer?.dispose();
    if (renderer && !contextLost) renderer.forceContextLoss();
    canvas.remove();
  }

  try {
    const context = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
      premultipliedAlpha: true,
    });
    if (!context) throw new Error("WebGL2 is unavailable");
    renderer = new WebGLRenderer({ canvas, context, alpha: true });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setClearColor(0xf2f3ee, 0);
    renderer.debug.onShaderError = fail;
    environment = createEnvironment(renderer, options.quality);
    scene.environment = environment.texture;
    scene.environmentRotation.y = 0.45;

    const key = new DirectionalLight(0xffffff, 2.1);
    key.position.set(-3, 5, 6);
    const rim = new DirectionalLight(0xe2e9ff, 0.65);
    rim.position.set(4, 1, -3);
    scene.add(key, rim, new AmbientLight(0xffffff, 0.25));
    filaments = createFilaments(options.quality);
    filaments.setShape(currentShape);
    filaments.setSpacing(options.spacing);
    root.add(filaments.group);
    root.quaternion.fromArray(options.rotation);
    root.position.y = 0.13;
    scene.add(root);
    camera.position.set(0, 0.7, 9);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0.13, 0);
    host.appendChild(canvas);

    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);
    host.addEventListener("pointerdown", onPointerDown);
    host.addEventListener("pointermove", onPointerMove, { passive: true });
    host.addEventListener("pointerup", onPointerUp);
    host.addEventListener("pointercancel", onPointerUp);
    host.addEventListener("lostpointercapture", onLostPointerCapture);
    document.addEventListener("visibilitychange", syncActivity);
    window.addEventListener("resize", resize, { passive: true });
    cleanup.push(
      () => canvas.removeEventListener("webglcontextlost", onContextLost),
      () => canvas.removeEventListener("webglcontextrestored", onContextRestored),
      () => host.removeEventListener("pointerdown", onPointerDown),
      () => host.removeEventListener("pointermove", onPointerMove),
      () => host.removeEventListener("pointerup", onPointerUp),
      () => host.removeEventListener("pointercancel", onPointerUp),
      () => host.removeEventListener("lostpointercapture", onLostPointerCapture),
      () => document.removeEventListener("visibilitychange", syncActivity),
      () => window.removeEventListener("resize", resize),
    );

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(resize);
      observer.observe(host);
      cleanup.push(() => observer.disconnect());
    }
    if (typeof IntersectionObserver !== "undefined") {
      const observer = new IntersectionObserver(
        (entries) => {
          intersecting = entries.some((entry) => entry.isIntersecting);
          syncActivity();
        },
        { threshold: 0 },
      );
      observer.observe(host);
      cleanup.push(() => observer.disconnect());
    } else {
      const checkBounds = () => {
        const bounds = host.getBoundingClientRect();
        intersecting =
          bounds.bottom > 0 &&
          bounds.top < window.innerHeight &&
          bounds.right > 0 &&
          bounds.left < window.innerWidth;
        syncActivity();
      };
      window.addEventListener("scroll", checkBounds, { passive: true });
      cleanup.push(() => window.removeEventListener("scroll", checkBounds));
    }
    resize();
  } catch {
    fail();
  }

  return {
    update(nextOptions: SceneOptions) {
      if (disposed || failed) return;
      const previousQuality = options.quality;
      const previousShape = options.shape;
      const rotationChanged = nextOptions.rotation !== rotationInput;
      rotationInput = nextOptions.rotation;
      options = normalizeOptions({
        ...nextOptions,
        rotation: rotationChanged ? nextOptions.rotation : options.rotation,
      }, options.spacing, options.rotation);
      if (rotationChanged) clearMomentum();
      if (options.shape !== previousShape) {
        elapsed = 0;
        currentShape = options.shape;
      }
      if (previousQuality !== options.quality) {
        try {
          const nextFilaments = createFilaments(options.quality);
          nextFilaments.setShape(currentShape);
          nextFilaments.setSpacing(options.spacing);
          if (filaments) {
            root.remove(filaments.group);
            filaments.dispose();
          }
          filaments = nextFilaments;
          root.add(filaments.group);
          if (renderer && !contextLost) {
            const nextEnvironment = createEnvironment(renderer, options.quality);
            environment?.dispose();
            environment = nextEnvironment;
            scene.environment = environment.texture;
          }
          resize();
        } catch {
          fail();
        }
      }

      if (!options.motion) {
        clearMomentum();
        stop();
      }
      filaments?.setSpacing(options.spacing);
      invalidated = true;
      schedule();
    },
    dispose,
  };
}
