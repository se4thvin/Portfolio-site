import { expect, test, type Page } from "@playwright/test";
import { DoubleSide, type InstancedBufferGeometry, type Mesh, type MeshPhysicalMaterial } from "three";
import { FILAMENT_DENSITY } from "../src/components/portfolio/scene/density";
import { createFilaments } from "../src/components/portfolio/scene/filaments";
import { DEFAULT_ORIENTATION, fitOrientation, projectPoint, rotateOrientation, surfaceEnvelope } from "../src/components/portfolio/scene/orientation";
import { profileAt, RIBBON_HALF_LENGTH, sampleSurface, SCULPTURE_FRAME, type FilamentSpacing } from "../src/components/portfolio/scene/surface";
import { EVOLUTION_SECONDS, shapeAtTime } from "../src/components/portfolio/scene/evolution";

const HERO_NAME = /Sethvin Nanayakkara.*Full Stack \/ Product \/ ML/;
type SurfaceState = {
  __portfolioTwist: number[];
  __portfolioSurface: { strands: number; bundles: number; triangles: number; halfLength: number } | null;
};

async function observeSurface(page: Page) {
  await page.addInitScript(() => {
    const state = window as typeof window & SurfaceState;
    state.__portfolioTwist = [];
    state.__portfolioSurface = null;
    const original = WebGL2RenderingContext.prototype.drawElementsInstanced;
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (
      this: WebGL2RenderingContext,
      ...args: Parameters<typeof original>
    ) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest("#home")) {
        const program = this.getParameter(this.CURRENT_PROGRAM) as WebGLProgram;
        const location = this.getUniformLocation(program, "uTwist");
        if (location) state.__portfolioTwist = Array.from(this.getUniform(program, location) as Float32Array);
        const strands = this.getUniformLocation(program, "uFilamentCount");
        const bundles = this.getUniformLocation(program, "uBundleCount");
        const halfLength = this.getUniformLocation(program, "uHalfLength");
        if (strands && bundles && halfLength) {
          state.__portfolioSurface = {
            strands: this.getUniform(program, strands) as number,
            bundles: this.getUniform(program, bundles) as number,
            triangles: args[1] * args[4] / 3,
            halfLength: this.getUniform(program, halfLength) as number,
          };
        }
      }
      return Reflect.apply(original, this, args);
    };
  });
}

async function surfaceTwist(page: Page) {
  return page.evaluate(() =>
    (window as typeof window & SurfaceState).__portfolioTwist
  );
}

async function expectLiveSculpture(page: Page) {
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-state", "live");
  await expect(page.locator("#home canvas")).toHaveCount(1);
  await expect(page.locator("#home canvas").locator("..").locator("..")).toHaveCSS("opacity", "1");
}

async function stopSculpture(page: Page) {
  const stage = page.getByTestId("sculpture-stage");
  if (await stage.getAttribute("data-motion") === "running") await stage.press("Space");
  await expect(stage).toHaveAttribute("data-motion", "stopped");
}

async function startSculpture(page: Page) {
  const stage = page.getByTestId("sculpture-stage");
  if (await stage.getAttribute("data-motion") === "stopped") await stage.press("Space");
  await expect(stage).toHaveAttribute("data-motion", "running");
}

async function captureSculpture(page: Page, path?: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  return page.locator("#home canvas").screenshot({ path });
}

async function comparePixels(page: Page, first: Buffer, second: Buffer) {
  return page.evaluate(async (sources) => {
    const images = await Promise.all(sources.map(async (source) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      return image;
    }));
    if (images[0].width !== images[1].width || images[0].height !== images[1].height) {
      throw new Error("The canvas dimensions changed during comparison.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = images[0].width;
    canvas.height = images[0].height;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const pixels = images.map((image) => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    });
    let changedPixels = 0;
    let maxDelta = 0;
    for (let i = 0; i < pixels[0].length; i += 4) {
      let delta = 0;
      for (let channel = 0; channel < 4; channel++) {
        delta = Math.max(delta, Math.abs(pixels[0][i + channel] - pixels[1][i + channel]));
      }
      if (delta > 0) changedPixels++;
      maxDelta = Math.max(maxDelta, delta);
    }
    return { changedPixels, maxDelta };
  }, [first.toString("base64"), second.toString("base64")]);
}

test("the ribbon is 25 percent longer without widening its cross-section", () => {
  expect(RIBBON_HALF_LENGTH).toBe(3.4 * 1.25);
  for (const [shape, fullWidth] of [[0, 2.14], [0.5, 2.8], [1, 2.7]]) {
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      expect(sampleSurface(u, 0, shape)[0]).toBeCloseTo(RIBBON_HALF_LENGTH * (u * 2 - 1), 12);
    }
    const left = sampleSurface(0.5, -1, shape);
    const right = sampleSurface(0.5, 1, shape);
    expect(Math.hypot(right[1] - left[1], right[2] - left[2])).toBeCloseTo(fullWidth, 12);
  }
  // Preserve the added length at rest; folded shapes still fit safely when needed.
  expect(fitOrientation(surfaceEnvelope(0.5, [0, 0, 0]), DEFAULT_ORIENTATION)).toBe(1);
});

test("reduced filament density preserves distinct grooves and a small geometry budget", () => {
  for (const quality of ["high", "low"] as const) {
    const density = FILAMENT_DENSITY[quality];
    expect(density.strands).toBe((quality === "high" ? 256 : 128) * 75);
    expect(density.bundles).toBe(quality === "high" ? 64 : 32);
    const filaments = createFilaments(quality);
    try {
      const mesh = filaments.group.children[0] as Mesh<InstancedBufferGeometry, MeshPhysicalMaterial>;
      const geometry = mesh.geometry;
      expect(geometry.instanceCount).toBe(density.strips);
      expect(geometry.getAttribute("position").count).toBe((density.segments + 1) * 2);
      expect(geometry.index!.count * geometry.instanceCount / 3).toBeLessThan(20_000);
      expect(geometry.boundingBox!.min.x).toBeLessThan(-RIBBON_HALF_LENGTH);
      expect(geometry.boundingBox!.max.x).toBeGreaterThan(RIBBON_HALF_LENGTH);
      expect(geometry.boundingSphere!.radius).toBeCloseTo(geometry.boundingBox!.max.length(), 12);
      expect(mesh.material.side).toBe(DoubleSide);
      expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
      const lanes = geometry.getAttribute("aFilament");
      expect(lanes.getX(0)).toBe(-1);
      expect(lanes.getX(lanes.count - 1) + 2 / density.strips).toBe(1);
    } finally {
      filaments.dispose();
    }
  }
});

test("the heading stays in front of the centered right-aligned ribbon", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900], [1920, 1080], [2880, 1728]]) {
    await page.setViewportSize({ width, height });
    const layout = await page.evaluate(() => {
      const hero = document.querySelector("#home")!.getBoundingClientRect();
      const heading = document.querySelector("h1")!;
      const title = heading.getBoundingClientRect();
      const name = heading.firstElementChild!.getBoundingClientRect();
      const subtitle = heading.lastElementChild!.getBoundingClientRect();
      const ribbon = document.querySelector("[data-testid=sculpture-stage]")!;
      const frame = ribbon.getBoundingClientRect();
      const patches = [...document.querySelectorAll("[data-ribbon-patch] > path:first-child")]
        .map((element) => element.getBoundingClientRect());
      const ribbonLeft = Math.min(...patches.map((patch) => patch.left));
      const ribbonRight = Math.max(...patches.map((patch) => patch.right));
      return {
        centerOffset: Math.abs(title.y + title.height / 2 - (hero.y + hero.height / 2)) / hero.height,
        ribbonCenterOffset: Math.abs(frame.y + frame.height / 2 - (title.y + title.height / 2)),
        alignmentOffset: Math.abs(name.x - subtitle.x),
        overlap: Math.min(name.bottom, Math.max(...patches.map((patch) => patch.bottom)))
          - Math.max(name.top, Math.min(...patches.map((patch) => patch.top))),
        ribbonCenterX: (ribbonLeft + ribbonRight) / 2,
        rightInset: hero.right - ribbonRight,
        ribbonLayer: Number(getComputedStyle(ribbon).zIndex),
        headingLayer: Number(getComputedStyle(heading).zIndex),
      };
    });
    expect(layout.centerOffset, `${width}px optical centering`).toBeLessThan(0.12);
    expect(layout.ribbonCenterOffset, `${width}px ribbon vertical centering`).toBeLessThan(1);
    expect(layout.alignmentOffset).toBeLessThan(1);
    expect(layout.overlap, `${width}px ribbon overlap`).toBeGreaterThan(0);
    expect(layout.ribbonCenterX).toBeGreaterThan(width / 2);
    expect(layout.rightInset, `${width}px visible right margin`).toBeGreaterThan(width * 0.05);
    expect(layout.headingLayer).toBeGreaterThan(layout.ribbonLayer);
    if (width === 390 || width === 2880) {
      await page.screenshot({ path: test.info().outputPath(`ribbon-centered-${width}.png`) });
    }
  }
});

test("desktop and mobile compile the dense filament field at the intended quality", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/hydration|hydrated|shader.*error|error.*shader/i.test(message.text())) errors.push(message.text());
  });
  await observeSurface(page);
  for (const [width, quality] of [[1440, "high"], [390, "low"]] as const) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    await page.goto("/");
    await expectLiveSculpture(page);
    const density = FILAMENT_DENSITY[quality];
    await expect.poll(() => page.evaluate(() =>
      (window as typeof window & SurfaceState).__portfolioSurface
    )).toEqual({
      strands: density.strands,
      bundles: density.bundles,
      triangles: density.strips * density.segments * 2,
      halfLength: RIBBON_HALF_LENGTH,
    });
    await stopSculpture(page);
    await page.getByTestId("sculpture-stage").evaluate((element) => element.blur());
    await page.locator("#home").screenshot({ path: test.info().outputPath(`dense-ribbon-${width}.png`) });
  }
  expect(errors).toEqual([]);
});

test("the dense ribbon remains visible from front, grazing, and back views", async ({ page }) => {
  await page.goto("/");
  await expectLiveSculpture(page);
  await stopSculpture(page);
  const ribbon = page.getByRole("group", { name: "Interactive ribbon" });
  for (const view of ["front", "grazing", "back"]) {
    if (view !== "front") {
      for (let turn = 0; turn < 4; turn++) await ribbon.press("ArrowRight");
    }
    const capture = await captureSculpture(page, test.info().outputPath(`dense-ribbon-${view}.png`));
    await test.info().attach(`dense-ribbon-${view}`, { body: capture, contentType: "image/png" });
    const coverage = await page.evaluate(async (source) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let occupied = 0;
      for (let offset = 0; offset < pixels.length; offset += 4) {
        if ([0, 1, 2].some((channel) => Math.abs(pixels[offset + channel] - pixels[channel]) > 12)) occupied++;
      }
      return occupied / (canvas.width * canvas.height);
    }, capture.toString("base64"));
    expect(coverage, `${view} must not disappear`).toBeGreaterThan(0.01);
    expect(coverage, `${view} must remain inset`).toBeLessThan(0.6);
  }
});

test("the ribbon evolves faster and keyboard stopping freezes the current form without a toolbar", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await observeSurface(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toBeVisible();
  await expectLiveSculpture(page);
  await expect(page.locator("#home input[type=range], #home summary")).toHaveCount(0);
  await expect(page.getByText("Change the ribbon's shape")).toHaveCount(0);
  await expect.poll(() => surfaceTwist(page)).toHaveLength(4);
  const initial = await surfaceTwist(page);
  await expect.poll(async () => {
    const current = await surfaceTwist(page);
    return Math.max(...current.map((value, index) => Math.abs(value - initial[index])));
  }).toBeGreaterThan(0.003);

  await expect(page.locator("#home button")).toHaveCount(1);
  await stopSculpture(page);
  await page.waitForTimeout(100);
  const paused = await surfaceTwist(page);
  expect(Math.max(...paused.map((value, index) => Math.abs(value - profileAt(0.5).twist[index])))).toBeGreaterThan(0.003);
  await page.waitForTimeout(600);
  expect(await surfaceTwist(page)).toEqual(paused);
  await startSculpture(page);
  await expect.poll(() => surfaceTwist(page)).not.toEqual(paused);
  expect(errors).toEqual([]);
});
test("the 24-second evolution reaches every form and loops continuously", () => {
  expect(EVOLUTION_SECONDS).toBe(24);
  expect(shapeAtTime(0)).toBeCloseTo(0.5, 12);
  expect(shapeAtTime(EVOLUTION_SECONDS / 4)).toBeCloseTo(1, 12);
  expect(shapeAtTime(EVOLUTION_SECONDS / 2)).toBeCloseTo(0.5, 12);
  expect(shapeAtTime(EVOLUTION_SECONDS * 3 / 4)).toBeCloseTo(0, 12);
  expect(shapeAtTime(EVOLUTION_SECONDS)).toBeCloseTo(0.5, 12);
  for (const initial of [0, 0.25, 0.5, 0.75, 1]) {
    expect(shapeAtTime(0, initial)).toBeCloseTo(initial, 12);
    for (let second = 0; second <= EVOLUTION_SECONDS; second++) {
      const value = shapeAtTime(second, initial);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
      expect(shapeAtTime(second + EVOLUTION_SECONDS, initial)).toBeCloseTo(value, 12);
      expect(Math.abs(shapeAtTime(second + 0.001, initial) - value)).toBeLessThan(Math.PI / EVOLUTION_SECONDS * 0.001 + 1e-9);
    }
  }
});

test("rotation has no angle limits and keeps every form inside the frame", () => {
  let rotation = DEFAULT_ORIENTATION;
  for (let i = 0; i < 16; i++) rotation = rotateOrientation(rotation, Math.PI / 8, 0);
  const dot = rotation.reduce((sum, value, index) => sum + value * DEFAULT_ORIENTATION[index], 0);
  expect(Math.abs(dot)).toBeCloseTo(1, 12);
  const spreads: FilamentSpacing[] = [[0, 0, 0], [0.65, 0.65, 0.65], [-0.65, -0.65, -0.65], [0.65, -0.65, 0.65]];
  for (const shape of [0, 0.25, 0.5, 0.75, 1]) {
    for (const spacing of spreads) {
      const envelope = surfaceEnvelope(shape, spacing);
      for (let horizontal = 0; horizontal < 8; horizontal++) {
        for (let vertical = 0; vertical < 8; vertical++) {
          const orientation = rotateOrientation(DEFAULT_ORIENTATION, horizontal * Math.PI / 4, vertical * Math.PI / 4);
          const scale = fitOrientation(envelope, orientation);
          let maxX = 0, maxY = 0;
          for (const point of envelope) {
            const [x, y] = projectPoint(point, orientation);
            maxX = Math.max(maxX, Math.abs(x * scale));
            maxY = Math.max(maxY, Math.abs(y * scale));
          }
          expect(maxX / SCULPTURE_FRAME.width).toBeLessThan(0.45);
          expect(maxY / SCULPTURE_FRAME.height).toBeLessThan(0.4);
        }
      }
    }
  }
});

test("arrow keys rotate the reduced-motion fallback and Home resets it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const ribbon = page.getByRole("group", { name: "Interactive ribbon" });
  const poster = page.getByTestId("sculpture-poster");
  await expect(poster.locator("[data-ribbon-patch]")).toHaveCount(256);
  await expect(poster.locator("path[fill^='url']")).toHaveCount(256);
  const strands = poster.locator('path[stroke="#56646e"]');
  expect(await strands.count()).toBeGreaterThan(0);
  expect(await strands.evaluateAll((paths, perPatch) => paths.every((path) =>
    path.getAttribute("d")!.split("M").length - 1 === perPatch
  ), FILAMENT_DENSITY.low.bundles / 8)).toBe(true);
  expect(await poster.locator("path").count()).toBeLessThan(600);
  await poster.screenshot({ path: test.info().outputPath("dense-ribbon-static-desktop.png") });
  const initialPath = await poster.locator("path").first().getAttribute("d");
  await ribbon.press("ArrowRight");
  await expect(poster.locator("path").first()).not.toHaveAttribute("d", initialPath!);
  await ribbon.press("Home");
  await expect(poster.locator("path").first()).toHaveAttribute("d", initialPath!);
  await expect(page.locator("#home canvas")).toHaveCount(0);
  for (const view of ["grazing", "back"]) {
    for (let turn = 0; turn < 4; turn++) await ribbon.press("ArrowRight");
    await poster.screenshot({ path: test.info().outputPath(`dense-ribbon-static-${view}.png`) });
  }
  await ribbon.press("Home");
  await expect(poster.locator("path").first()).toHaveAttribute("d", initialPath!);
  await page.setViewportSize({ width: 390, height: 844 });
  await poster.screenshot({ path: test.info().outputPath("dense-ribbon-static-phone.png") });
});

test("normal links still lead directly to portfolio content", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "View my work" }).click();
  await expect(page).toHaveURL(/#projects$/);
  await expect(page.locator("#projects")).toBeInViewport();
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /Experience/ }).click();
  await expect(page).toHaveURL(/#work$/);
  await expect(page.getByRole("link", { name: /Let.s talk/ })).toHaveAttribute("rel", "noopener noreferrer");
});

test("keyboard rotation works without a separate control panel", async ({ page }) => {
  await page.goto("/");
  await expectLiveSculpture(page);
  await stopSculpture(page);
  const ribbon = page.getByRole("group", { name: "Interactive ribbon" });
  const baseline = await captureSculpture(page);
  await ribbon.press("ArrowRight");
  await ribbon.press("ArrowUp");
  await page.waitForTimeout(100);
  expect((await comparePixels(page, baseline, await captureSculpture(page))).changedPixels).toBeGreaterThan(1000);
  await ribbon.press("Home");
  await page.waitForTimeout(100);
  const restored = await comparePixels(page, baseline, await captureSculpture(page));
  expect(restored.maxDelta).toBeLessThanOrEqual(1);
  expect(restored.changedPixels).toBeLessThanOrEqual(32);
});

test("mouse dragging rotates around the fixed center without changing the form", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await observeSurface(page);
  await page.goto("/");
  await expectLiveSculpture(page);
  await stopSculpture(page);
  const baseline = await captureSculpture(page);
  const initialTwist = await surfaceTwist(page);
  const bounds = (await page.getByTestId("sculpture-stage").boundingBox())!;
  for (const [dx, dy] of [[180, 0], [0, -120], [-120, 100]]) {
    const x = bounds.x + bounds.width * 0.5;
    const y = bounds.y + bounds.height * 0.45;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(100);
    const changed = await comparePixels(page, baseline, await captureSculpture(page));
    expect(changed.changedPixels).toBeGreaterThan(1000);
    expect(await surfaceTwist(page)).toEqual(initialTwist);
    await expect(page.locator("#home canvas").locator("..")).toHaveCSS("cursor", "grab");
    await page.getByRole("group", { name: "Interactive ribbon" }).press("Home");
    await page.waitForTimeout(100);
    const restored = await captureSculpture(page);
    const difference = await comparePixels(page, baseline, restored);
    if (difference.maxDelta > 1 || difference.changedPixels > 32) {
      await test.info().attach("rotation-baseline", { body: baseline, contentType: "image/png" });
      await test.info().attach("rotation-reset", { body: restored, contentType: "image/png" });
    }
    expect(difference.maxDelta, `Reset after dragging ${dx}, ${dy}`).toBeLessThanOrEqual(1);
    expect(difference.changedPixels).toBeLessThanOrEqual(32);
  }
  expect(errors).toEqual([]);
});

test("GPU drawing stops while paused and while the study is offscreen", async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as typeof window & { __portfolioDraws: number };
    state.__portfolioDraws = 0;
    const original = WebGL2RenderingContext.prototype.drawElementsInstanced;
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (
      this: WebGL2RenderingContext,
      ...args: Parameters<typeof original>
    ) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest("#home")) {
        state.__portfolioDraws++;
      }
      return Reflect.apply(original, this, args);
    };
  });
  const draws = () => page.evaluate(() =>
    (window as typeof window & { __portfolioDraws: number }).__portfolioDraws
  );
  await page.goto("/");
  await expectLiveSculpture(page);
  const initial = await draws();
  await expect.poll(draws).toBeGreaterThan(initial);
  await stopSculpture(page);
  await page.waitForTimeout(300);
  const paused = await draws();
  await page.waitForTimeout(350);
  expect(await draws()).toBe(paused);
  await page.getByRole("group", { name: "Interactive ribbon" }).press("ArrowRight");
  await expect.poll(draws).toBeGreaterThan(paused);
  await startSculpture(page);
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const offscreen = await draws();
  await page.waitForTimeout(350);
  expect(await draws()).toBe(offscreen);
  await page.locator("#home").scrollIntoViewIfNeeded();
  await expect.poll(draws).toBeGreaterThan(offscreen);
});
test("reduced motion stays static and follows the system preference without visible controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const stage = page.getByTestId("sculpture-stage");
  await expect(stage).toHaveAttribute("tabindex", "0");
  await expect(page.locator("#home canvas")).toHaveCount(0);
  await expect(stage).toHaveAttribute("data-state", "poster");
  await expect(page.getByTestId("sculpture-poster")).toHaveCSS("opacity", "1");
  await stage.focus();
  const scrollBefore = await page.evaluate(() => scrollY);
  await stage.press("Space");
  await expect(page.locator("#home canvas")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expectLiveSculpture(page);
  expect(await page.evaluate(() => scrollY)).toBe(scrollBefore);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("#home canvas")).toHaveCount(0);
  await expect(stage).toHaveAttribute("data-state", "poster");
  await expect(stage).toHaveAttribute("data-motion", "stopped");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expectLiveSculpture(page);
});

test("WebGL failure leaves the hero, fallback, and portfolio navigation usable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (["webgl", "webgl2", "experimental-webgl"].includes(type)) return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-failed", "true");
  await expect(page.locator("#home canvas")).toHaveCount(0);
  await expect(page.getByTestId("sculpture-poster")).toHaveCSS("opacity", "1");
  await page.getByRole("link", { name: "View my work" }).click();
  await expect(page).toHaveURL(/#projects$/);
});

test("context loss returns to the static composition without an uncaught exception", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expectLiveSculpture(page);
  await page.locator("#home canvas").evaluate((canvas) => {
    const context = (canvas as HTMLCanvasElement).getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-state", "poster");
  await expect(page.getByTestId("sculpture-poster")).toHaveCSS("opacity", "1");
  expect(errors).toEqual([]);
});

test("the hero fits phone, tablet, and desktop widths", async ({ page }) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toBeVisible();
    await expectLiveSculpture(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
    const bounds = await page.getByRole("heading", { level: 1 }).boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    const controlBounds = (await page.locator("[data-audio-toggle]").boundingBox())!;
    expect(controlBounds.x).toBeGreaterThanOrEqual(0);
    expect(controlBounds.x + controlBounds.width).toBeLessThanOrEqual(width);
  }
});

test("the page remains usable without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1440, height: 1000 },
  });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3100/");
    await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toBeVisible();
    await expect(page.locator("#home canvas")).toHaveCount(0);
    await expect(page.getByTestId("sculpture-poster")).toBeVisible();
    await expect(page.getByRole("button", { name: "Turn on ambient sound" })).toBeDisabled();
    await expect(page.locator("#home").getByRole("slider")).toHaveCount(0);
    await page.getByRole("link", { name: "View my work" }).click();
    await expect(page).toHaveURL(/#projects$/);
    await expect(page.locator("#projects")).toBeInViewport();
    await expect(page.getByRole("heading", { name: /Professional work/ })).toBeVisible();
    const details = page.locator("#work details").first();
    await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "");
    await expect(details.locator("p")).toBeVisible();
  } finally {
    await context.close();
  }
});

test("the retired blog routes redirect to the portfolio", async ({ page }) => {
  for (const route of ["/blog/", "/blog/hello-world/"]) {
    await page.goto(route);
    await expect(page).toHaveURL("http://127.0.0.1:3100/");
    await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toBeVisible();
  }
});

test("the full portfolio exposes experience, projects and working contact links", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#projects article")).toHaveCount(4);
  await expect(page.locator("#work ol > li")).toHaveCount(8);
  await expect(page.locator("#work ol > li").first()).toContainText("Principal Member of Technical Staff");
  await expect(page.locator("#work ol > li").filter({ hasText: "Series.so" })).toContainText("July 2025 — July 2026");
  await expect(page.locator("#contact").getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/se4thvin");
  await expect(page.locator("#contact").getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/sethvin/");
  await expect(page.locator("#education")).toContainText("University of Texas at Dallas");
  await expect(page.locator("#education")).toContainText("B.S. Computer Science & B.S. Computer Engineering");
  await expect(page.locator("#about")).toContainText("Computer Science and Computer Engineering");
  await expect(page.locator("#about")).toContainText("how AI and ML can be used to make the world a better place");
  await expect(page.locator("#about")).toContainText("Previously, I worked on Apple's Core OS team, developing system daemons and shared frameworks across Apple platforms.");
  await expect(page.getByRole("heading", { name: "Building Agentic Systems at Series." })).toBeVisible();
  await expect(page.locator("#projects article").first()).toContainText("agent handoffs");
  await expect(page.locator("#home")).toContainText("end-to-end ownership of systems and build products from 0 to 1");
  await expect(page.locator("main")).not.toContainText(/\bA2A\b|\bFinance\b/);
  const details = page.locator("#work details").first();
  await details.locator("summary").click();
  await expect(details.locator("p")).toBeVisible();
  await expect(page.locator("#contact a[href^='mailto:']")).toHaveCount(2);
  await page.getByRole("link", { name: "Back to the beginning" }).click();
  await expect(page).toHaveURL(/#home$/);
});

test("the retired world route redirects to the portfolio", async ({ page }) => {
  await page.goto("/world/");
  await expect(page).toHaveURL("http://127.0.0.1:3100/");
  await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toBeVisible();
});
