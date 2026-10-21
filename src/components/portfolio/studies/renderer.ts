import {
  ACESFilmicToneMapping, AmbientLight, DirectionalLight, Group, InstancedMesh,
  OrthographicCamera, PMREMGenerator, Scene, SRGBColorSpace, WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { clamp, STUDIES, studyView, type StudyKind, type StudyOptions } from "./model";
import { StudyResources, type StudyModel } from "./resources";
import { createNetworkStudy } from "./network";
import { createSystemsStudy } from "./systems";
import { createSignalStudy } from "./signal";
import { createGestureStudy } from "./gesture";

const factories = {
  network: createNetworkStudy,
  systems: createSystemsStudy,
  signal: createSignalStudy,
  gesture: createGestureStudy,
};

function normalize(kind: StudyKind, options: StudyOptions): StudyOptions {
  return {
    selection: clamp(options.selection, 0, Math.max(0, STUDIES[kind].choices.length - 1)),
    inspection: clamp(options.inspection),
    yaw: Number.isFinite(options.yaw) ? options.yaw % (Math.PI * 2) : 0,
    pitch: Number.isFinite(options.pitch) ? options.pitch % (Math.PI * 2) : 0,
    motion: Boolean(options.motion),
  };
}

function studioEnvironment(renderer: WebGLRenderer) {
  const room = new RoomEnvironment();
  const generator = new PMREMGenerator(renderer);
  try {
    return generator.fromScene(room, 0.04, 0.1, 100, { size: 128 });
  } finally {
    room.traverse((object) => { if (object instanceof InstancedMesh) object.dispose(); });
    room.dispose();
    generator.dispose();
  }
}

export function mountStudy(
  host: HTMLDivElement,
  kind: StudyKind,
  initialOptions: StudyOptions,
  callbacks: { onReady: () => void; onError: () => void },
) {
  let options = normalize(kind, initialOptions);
  let renderer: WebGLRenderer | undefined;
  let environment: WebGLRenderTarget | undefined;
  let model: StudyModel | undefined;
  let disposed = false;
  let failed = false;
  let contextLost = false;
  let ready = false;
  let frame = 0;
  let lastRender = 0;
  let elapsed = 0;
  let selection = options.selection;
  let dirty = true;
  let width = 0;
  let height = 0;
  const resources = new StudyResources();
  const release: (() => void)[] = [];
  const scene = new Scene();
  const root = new Group();
  const camera = new OrthographicCamera(-4, 4, 3, -3, 0.1, 40);
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";

  function inViewport() {
    const bounds = host.getBoundingClientRect();
    return bounds.bottom > 0 && bounds.top < window.innerHeight && bounds.right > 0 && bounds.left < window.innerWidth;
  }
  let visible = inViewport();

  function canRender() {
    return !disposed && !failed && !contextLost && visible && !document.hidden && width > 0 && height > 0;
  }

  function stop() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    lastRender = 0;
  }

  function schedule() {
    if (!frame && canRender()) frame = window.requestAnimationFrame(render);
  }

  function fail() {
    if (failed || disposed) return;
    failed = true;
    stop();
    canvas.style.visibility = "hidden";
    callbacks.onError();
    // Shader failures can arrive inside render(); release the active program
    // only after that draw stack has unwound.
    queueMicrotask(dispose);
  }

  function render(now: number) {
    frame = 0;
    if (!canRender() || !renderer || !model) return;
    if (options.motion && !dirty && lastRender && now - lastRender < 1000 / 30 - 1) {
      schedule();
      return;
    }
    const delta = lastRender ? Math.min((now - lastRender) / 1000, 0.066) : 0;
    lastRender = now;
    if (options.motion) {
      elapsed += delta;
      selection += (options.selection - selection) * (1 - Math.exp(-delta * 13));
      if (Math.abs(selection - options.selection) < 0.0001) selection = options.selection;
    }
    const yaw = options.yaw + Math.sin(elapsed * 0.17) * 0.055;
    const pitch = options.pitch + Math.sin(elapsed * 0.13) * 0.025;
    const view = studyView(kind, yaw, pitch, width / height);
    root.rotation.set(pitch + STUDIES[kind].angles[1], yaw + STUDIES[kind].angles[0], 0, "XYZ");
    root.scale.setScalar(view.scale);
    try {
      model.update({ time: elapsed, selection, inspection: options.inspection });
      renderer.render(scene, camera);
    } catch {
      fail();
      return;
    }
    dirty = false;
    if (!ready && !failed && !disposed && !contextLost) {
      ready = true;
      callbacks.onReady();
    }
    if (options.motion) schedule();
  }

  function syncActivity() {
    if (canRender()) {
      dirty = true;
      schedule();
    } else {
      stop();
    }
  }

  function resize() {
    if (disposed || failed || !renderer) return;
    if (typeof IntersectionObserver === "undefined") visible = inViewport();
    width = host.clientWidth;
    height = host.clientHeight;
    if (width && height && !contextLost) {
      try {
        const view = studyView(kind, options.yaw, options.pitch, width / height);
        camera.left = -view.width / 2;
        camera.right = view.width / 2;
        camera.top = view.height / 2;
        camera.bottom = -view.height / 2;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 500 ? 1.5 : 1.75));
        renderer.setSize(width, height, false);
      } catch {
        fail();
        return;
      }
    }
    syncActivity();
  }

  function loseContext(event: Event) {
    event.preventDefault();
    contextLost = true;
    fail();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    stop();
    release.reverse().forEach((cleanup) => cleanup());
    resources.dispose();
    environment?.dispose();
    scene.environment = null;
    scene.clear();
    root.clear();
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
    if (!context) throw new Error("WebGL2 unavailable");
    renderer = new WebGLRenderer({ canvas, context, alpha: true });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setClearColor(0xe4e9e1, 0);
    renderer.debug.onShaderError = fail;
    environment = studioEnvironment(renderer);
    scene.environment = environment.texture;
    scene.environmentRotation.y = 0.45;
    const key = new DirectionalLight(0xffffff, 2.2);
    key.position.set(-3, 5, 6);
    const rim = new DirectionalLight(0xd8e4ff, 0.9);
    rim.position.set(4, 2, -3);
    scene.add(key, rim, new AmbientLight(0xffffff, 0.35), root);
    model = factories[kind](resources);
    root.add(model.group);
    camera.position.set(0, 0, 12);
    camera.lookAt(0, 0, 0);
    host.appendChild(canvas);
    canvas.addEventListener("webglcontextlost", loseContext);
    document.addEventListener("visibilitychange", syncActivity);
    window.addEventListener("resize", resize, { passive: true });
    release.push(
      () => canvas.removeEventListener("webglcontextlost", loseContext),
      () => document.removeEventListener("visibilitychange", syncActivity),
      () => window.removeEventListener("resize", resize),
    );
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(resize);
      observer.observe(host);
      release.push(() => observer.disconnect());
    }
    if (typeof IntersectionObserver !== "undefined") {
      const observer = new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        syncActivity();
      });
      observer.observe(host);
      release.push(() => observer.disconnect());
    } else {
      const check = () => { visible = inViewport(); syncActivity(); };
      window.addEventListener("scroll", check, { passive: true });
      release.push(() => window.removeEventListener("scroll", check));
    }
    resize();
  } catch {
    fail();
  }

  return {
    update(next: StudyOptions, snapSelection = false) {
      if (disposed || failed) return;
      const previous = options;
      options = normalize(kind, next);
      if (!options.motion) {
        stop();
        if (options.selection !== previous.selection) selection = options.selection;
      }
      if (snapSelection) selection = options.selection;
      dirty = true;
      schedule();
    },
    dispose,
  };
}
