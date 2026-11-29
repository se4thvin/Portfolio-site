import { expect, test, type Page } from "@playwright/test";

const HERO_NAME = /Sethvin Nanayakkara.*ML \/ Product \/ Full Stack/;

type Probe = { __audioContexts: number; __plateDraws: number };

/* Counts AudioContexts and plate draw calls, so tests can prove nothing plays on load and drawing pauses. */
async function probe(page: Page) {
  await page.addInitScript(() => {
    const state = window as typeof window & Probe;
    state.__audioContexts = 0;
    state.__plateDraws = 0;
    const Original = window.AudioContext;
    if (Original) {
      window.AudioContext = class extends Original {
        constructor(...args: ConstructorParameters<typeof AudioContext>) { super(...args); state.__audioContexts++; }
      };
    }
    const draw = WebGL2RenderingContext.prototype.drawArrays;
    WebGL2RenderingContext.prototype.drawArrays = function (this: WebGL2RenderingContext, ...args: Parameters<typeof draw>) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest("[data-testid=plate-stage]")) state.__plateDraws++;
      return Reflect.apply(draw, this, args);
    };
  });
}

const probed = (page: Page) => page.evaluate(() => {
  const state = window as typeof window & Probe;
  return { audio: state.__audioContexts, draws: state.__plateDraws };
});

async function expectLivePlate(page: Page) {
  await expect(page.getByTestId("plate-stage")).toHaveAttribute("data-state", "live");
  await expect(page.getByTestId("plate-stage")).toHaveCSS("opacity", "1");
  await expect(page.getByTestId("plate-keys")).toBeVisible();
}

async function finishIntro(page: Page) {
  await expect(page.locator("#home")).toHaveAttribute("data-intro", "done", { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "1");
}

const plateShot = (page: Page) => page.getByTestId("plate-stage").locator("canvas").screenshot();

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

test("the name is written by a stream of dots that hardens letter by letter", async ({ page }) => {
  // The intro is skipped when the page starts late, so warm the dev server's first compile up first.
  await page.goto("/");
  await page.goto("/");
  const hero = page.locator("#home");
  const heading = page.getByRole("heading", { level: 1, name: HERO_NAME });
  await expect(heading).toBeAttached();
  await expect(hero).toHaveAttribute("data-intro", "running", { timeout: 10_000 });
  const width = (await heading.boundingBox())!.width;
  // Sample the hardening front while the dots arrive: it must sweep across the type, not jump at the end.
  const fronts: number[] = [];
  for (let i = 0; i < 40 && (await hero.getAttribute("data-intro")) === "running"; i++) {
    const front = await heading.evaluate((element) => parseFloat(getComputedStyle(element).getPropertyValue("--intro-b")));
    if (Number.isFinite(front)) fronts.push(front);
    await page.waitForTimeout(120);
  }
  const partial = fronts.filter((front) => front > 40 && front < width - 40);
  expect(partial.length, `fronts ${fronts.map(Math.round).join(", ")}`).toBeGreaterThan(1);
  for (let i = 1; i < fronts.length; i++) expect(fronts[i]).toBeGreaterThanOrEqual(fronts[i - 1] - 0.5);
  await finishIntro(page);
  await expect(heading).not.toHaveCSS("mask-image", /gradient/);
  await expectLivePlate(page);
});

test("nothing plays on load, and keys 1 to 8 play the scale on the plate", async ({ page }) => {
  await probe(page);
  await page.goto("/");
  await finishIntro(page);
  await expectLivePlate(page);
  await expect(page.locator("audio")).toHaveCount(0);
  expect((await probed(page)).audio).toBe(0);
  const keys = page.getByTestId("plate-keys");
  await expect(keys.getByRole("button")).toHaveCount(11);
  await expect(page.getByText(/Plate · keys/)).toHaveCount(0);

  await page.waitForTimeout(1500);
  const before = await plateShot(page);
  await page.keyboard.press("6");
  await expect(keys.getByRole("button", { name: "Play La (A4)" })).toHaveAttribute("aria-pressed", "true");
  expect((await probed(page)).audio).toBe(1);
  await page.waitForTimeout(1800);
  const after = await plateShot(page);
  const change = await comparePixels(page, before, after);
  expect(change.changedPixels, "the sand moves to the new figure").toBeGreaterThan(500);

  await page.keyboard.press("1");
  await expect(keys.getByRole("button", { name: "Play Do (C4)" })).toHaveAttribute("aria-pressed", "true");
  await keys.getByRole("button", { name: "Play Do (C4)" }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(keys.getByRole("button", { name: "Play Re (D4)" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowDown");
  await expect(keys.getByRole("button", { name: "Play Do (C4)" })).toHaveAttribute("aria-pressed", "true");
  await keys.getByRole("button", { name: "Play the scale up" }).click();
  await expect(keys.getByRole("button", { name: "Play Do′ (C5)" })).toHaveAttribute("aria-pressed", "true", { timeout: 6000 });
  await keys.getByRole("button", { name: "Play the scale down" }).click();
  await expect(keys.getByRole("button", { name: "Play Do (C4)" })).toHaveAttribute("aria-pressed", "true", { timeout: 6000 });

  // A click on the plate strikes the next note; links keep working normally.
  await page.mouse.click(1100, 300);
  await expect(keys.getByRole("button", { name: "Play Re (D4)" })).toHaveAttribute("aria-pressed", "true");
});

test("held keys make chords, the readout names them, and the song plays through", async ({ page }) => {
  await page.goto("/");
  await finishIntro(page);
  await expectLivePlate(page);
  const keys = page.getByTestId("plate-keys");
  const readout = page.getByTestId("plate-chord");
  await page.keyboard.press("3");
  await expect(readout).toHaveText("Mi · E4");
  await page.waitForTimeout(400);
  await page.keyboard.down("1");
  await page.keyboard.down("5");
  await expect(readout).toHaveText("C G · perfect fifth");
  await page.keyboard.down("3");
  await expect(readout).toHaveText("C E G · C major");
  for (const name of ["Play Do (C4)", "Play Mi (E4)", "Play Sol (G4)"]) {
    await expect(keys.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  }
  const chordShot = await plateShot(page);
  await page.keyboard.up("1"); await page.keyboard.up("3"); await page.keyboard.up("5");
  await page.waitForTimeout(400);
  await page.keyboard.press("3");
  await page.waitForTimeout(1500);
  const single = await plateShot(page);
  expect((await comparePixels(page, chordShot, single)).changedPixels, "a chord makes a different figure").toBeGreaterThan(500);
  // 9 is no longer a key
  await page.keyboard.press("9");
  await expect(readout).toHaveText("Mi · E4");

  const song = page.getByTestId("plate-song");
  await song.click();
  await expect(song).toHaveAttribute("aria-pressed", "true");
  await expect(readout).toHaveText(/C E G · C major/);
  await expect(readout).toHaveText(/A minor/, { timeout: 5000 });
  await song.click();
  await expect(song).toHaveAttribute("aria-pressed", "false");
});

test("the plate keys and drawing pause while the hero is off screen", async ({ page }) => {
  await probe(page);
  await page.goto("/");
  await finishIntro(page);
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await page.keyboard.press("4");
  expect((await probed(page)).audio).toBe(0);
  await page.waitForTimeout(400);
  const settled = (await probed(page)).draws;
  await page.waitForTimeout(800);
  expect((await probed(page)).draws, "no drawing while the hero is off screen").toBe(settled);
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(async () => (await probed(page)).draws).toBeGreaterThan(settled);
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

test("reduced motion shows the name at once and keeps the plate still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await probe(page);
  await page.goto("/");
  await expect(page.locator("#home")).toHaveAttribute("data-intro", "done");
  await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toHaveCSS("opacity", "1");
  await expectLivePlate(page);
  await page.waitForTimeout(300);
  const settled = (await probed(page)).draws;
  await page.waitForTimeout(800);
  expect((await probed(page)).draws).toBe(settled);
  await page.keyboard.press("3");
  await expect(page.getByRole("button", { name: "Play Mi (E4)" })).toHaveAttribute("aria-pressed", "true");
  expect((await probed(page)).draws).toBeGreaterThan(settled);
});

test("WebGL failure leaves the name, the hero and navigation usable", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (["webgl", "webgl2", "experimental-webgl"].includes(type)) return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto("/");
  await expect(page.getByTestId("plate-stage")).toHaveAttribute("data-state", "failed");
  await expect(page.locator("#home")).toHaveAttribute("data-intro", "done");
  await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toHaveCSS("opacity", "1");
  await expect(page.getByTestId("plate-keys")).toBeHidden();
  await page.getByRole("link", { name: "View my work" }).click();
  await expect(page).toHaveURL(/#projects$/);
});

test("context loss hides the plate without an uncaught exception", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await finishIntro(page);
  await expectLivePlate(page);
  await page.getByTestId("plate-stage").locator("canvas").evaluate((canvas) => {
    const context = (canvas as HTMLCanvasElement).getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  });
  await expect(page.getByTestId("plate-stage")).toHaveAttribute("data-state", "failed");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "1");
  expect(errors).toEqual([]);
});

test("the hero fits phone, tablet, and desktop widths", async ({ page }) => {
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    await page.goto("/");
    await finishIntro(page);
    await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toBeVisible();
    await expectLivePlate(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
    const bounds = await page.getByRole("heading", { level: 1 }).boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    for (const button of await page.getByTestId("plate-keys").getByRole("button").all()) {
      if (!(await button.isVisible())) continue;
      const box = (await button.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    if (width === 390 || width === 1440) await page.screenshot({ path: test.info().outputPath(`hero-${width}.png`) });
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
    await expect(page.getByRole("heading", { level: 1, name: HERO_NAME })).toHaveCSS("opacity", "1");
    await expect(page.getByTestId("plate-keys")).toBeHidden();
    await expect(page.locator("#home audio")).toHaveCount(0);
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
  await expect(page.locator("#work ol > li")).toHaveCount(9);
  await expect(page.locator("#work ol > li").first()).toContainText("ML GPU Engineer");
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
