import { expect, test, type Page } from "@playwright/test";
import { advanceInertia, limitVelocity, RIBBON_INERTIA, type AngularVelocity } from "../src/components/portfolio/scene/inertia";

test("inertia has a gentle speed cap, monotonic exponential decay, and a finite stop", () => {
  const limited = limitVelocity([50, -30]);
  expect(Math.hypot(...limited)).toBeCloseTo(RIBBON_INERTIA.maxSpeed, 12);
  expect(limitVelocity([Number.NaN, 2])).toEqual([0, 0]);
  let velocity = limited;
  let angle = [0, 0];
  for (let frame = 0; frame < 240; frame++) {
    const next = advanceInertia(velocity, 1 / 120);
    expect(Math.hypot(...next.velocity)).toBeLessThanOrEqual(Math.hypot(...velocity) + 1e-12);
    angle = angle.map((value, index) => value + next.angle[index]);
    velocity = next.velocity;
  }
  expect(velocity).toEqual([0, 0]);
  expect(Math.hypot(...angle)).toBeLessThan(0.67);
  expect(Math.hypot(...angle)).toBeGreaterThan(0.6);
  expect(advanceInertia([0, 0], 100).angle).toEqual([0, 0]);
  expect(advanceInertia([1, 0], Number.NaN).velocity).toEqual([1, 0]);
});

test("integrated drag momentum is independent of frame rate", () => {
  const initial: AngularVelocity = [1.2, -0.7];
  const seconds = 0.75;
  const once = advanceInertia(initial, seconds);
  for (const fps of [30, 60, 120]) {
    let velocity = initial;
    const angle = [0, 0];
    const steps = fps;
    for (let frame = 0; frame < steps; frame++) {
      const next = advanceInertia(velocity, seconds / steps);
      angle[0] += next.angle[0];
      angle[1] += next.angle[1];
      velocity = next.velocity;
    }
    for (const index of [0, 1]) {
      expect(angle[index]).toBeCloseTo(once.angle[index], 12);
      expect(velocity[index]).toBeCloseTo(once.velocity[index], 12);
    }
  }
});

async function observeRotation(page: Page) {
  await page.addInitScript(() => {
    const state = window as typeof window & { __ribbonMatrix: number[] };
    state.__ribbonMatrix = [];
    const original = WebGL2RenderingContext.prototype.drawElementsInstanced;
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (
      this: WebGL2RenderingContext, ...args: Parameters<typeof original>
    ) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest("#home")) {
        const program = this.getParameter(this.CURRENT_PROGRAM) as WebGLProgram;
        if (this.getUniformLocation(program, "uTwist")) {
          const matrix = this.getUniformLocation(program, "modelViewMatrix");
          if (matrix) state.__ribbonMatrix = Array.from(this.getUniform(program, matrix) as Float32Array);
        }
      }
      return Reflect.apply(original, this, args);
    };
  });
}

async function flick(page: Page) {
  const bounds = (await page.getByTestId("sculpture-stage").boundingBox())!;
  const x = bounds.x + bounds.width * 0.45;
  const y = bounds.y + bounds.height * 0.45;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 24, { steps: 8 });
  await page.mouse.up();
  return { x, y };
}

test("releasing a drag keeps rotating briefly, then settles without visible controls", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await observeRotation(page);
  await page.goto("/");
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-state", "live");
  const host = page.locator("#home canvas").locator("..");
  await flick(page);
  await expect(host).toHaveAttribute("data-inertia", "coasting");
  const before = await page.evaluate(() => (window as typeof window & { __ribbonMatrix: number[] }).__ribbonMatrix);
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => (window as typeof window & { __ribbonMatrix: number[] }).__ribbonMatrix);
  expect(Math.hypot(...after.slice(0, 12).map((value, index) => value - before[index]))).toBeGreaterThan(0.02);
  await expect(host).toHaveAttribute("data-inertia", "idle", { timeout: 5000 });
  await expect(page.locator("#home button")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("new grabs, keyboard reset, stopping, and hidden pages cancel momentum", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-state", "live");
  const stage = page.getByTestId("sculpture-stage");
  const host = page.locator("#home canvas").locator("..");
  const { x, y } = await flick(page);
  await expect(host).toHaveAttribute("data-inertia", "coasting");
  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(host).toHaveAttribute("data-inertia", "idle");
  await page.waitForTimeout(180);
  await page.mouse.up();
  await expect(host).toHaveAttribute("data-inertia", "idle");
  await flick(page);
  await stage.press("Home");
  await expect(host).toHaveAttribute("data-inertia", "idle");
  await flick(page);
  await stage.press("Space");
  await expect(host).toHaveAttribute("data-inertia", "idle");
  await expect(stage).toHaveAttribute("data-motion", "stopped");
  await stage.press("Space");
  await flick(page);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(host).toHaveAttribute("data-inertia", "idle");
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(host).toHaveAttribute("data-inertia", "idle");
});

test("holding after a drag does not launch stale momentum, and scrolling away cancels a glide", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-state", "live");
  const host = page.locator("#home canvas").locator("..");
  const bounds = (await page.getByTestId("sculpture-stage").boundingBox())!;
  const x = bounds.x + bounds.width * 0.45;
  const y = bounds.y + bounds.height * 0.45;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 24, { steps: 8 });
  await page.waitForTimeout(180);
  await page.mouse.up();
  await expect(host).toHaveAttribute("data-inertia", "idle");
  await flick(page);
  await expect(host).toHaveAttribute("data-inertia", "coasting");
  await page.evaluate(() => document.querySelector("#about")!.scrollIntoView({ behavior: "instant" }));
  await expect(host).toHaveAttribute("data-inertia", "idle");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(host).toHaveAttribute("data-inertia", "idle");
});
