import { expect, test, type Page } from "@playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: "reduce",
});

const sizes = [
  [320, 568], [360, 740], [375, 812], [390, 844], [430, 932],
  [568, 320], [844, 390], [768, 1024], [1024, 768],
] as const;

async function openPortfolio(page: Page, hash = "") {
  await page.addInitScript(() => localStorage.setItem("portfolio-sound", "off"));
  await page.goto(`/${hash}`);
  await expect(page.locator("[data-audio-toggle]")).toBeEnabled();
}

async function expectNoOverflow(page: Page, width: number) {
  const dimensions = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
    layout: innerWidth,
  }));
  expect(dimensions.client).toBe(width);
  // Mobile browsers can expand innerWidth to conceal content overflow by zooming out.
  expect(dimensions.scroll, JSON.stringify(dimensions)).toBeLessThanOrEqual(width + 1);
  expect(dimensions.layout, JSON.stringify(dimensions)).toBeLessThanOrEqual(width + 1);
}

test("phone, landscape, and tablet layouts stay within the real viewport", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openPortfolio(page);
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expectNoOverflow(page, width);
    for (const element of await page.locator("[data-project-media], [data-photo]").all()) {
      const bounds = (await element.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
    }
    if (width === 320 || width === 844) {
      await page.screenshot({ path: test.info().outputPath(`mobile-home-${width}.png`) });
    }
  }
  expect(errors).toEqual([]);
});

test("200 percent text does not force a narrow phone to zoom out", async ({ page }) => {
  await openPortfolio(page);
  await page.addStyleTag({ content: ":root { font-size: 200%; }" });
  for (const width of [320, 375, 430, 768, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await expectNoOverflow(page, width);
  }
  await expect(page.locator("#projects article").first().locator("p").filter({ hasText: "As a Founding Engineer" })).toHaveCSS("font-size", "30px");
});

test("touch navigation has usable targets and artwork preserves pinch zoom", async ({ page }) => {
  await openPortfolio(page);
  for (const width of [320, 390, 844, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    const smallTargets = await page.locator("main a, main summary, [data-audio-toggle]").evaluateAll((elements) =>
      elements.flatMap((element) => {
        const bounds = element.getBoundingClientRect();
        if (!bounds.width || !bounds.height || getComputedStyle(element).visibility === "hidden") return [];
        return bounds.height < 43.9 || bounds.width < 43.9
          ? [{ text: element.textContent?.trim(), width: bounds.width, height: bounds.height }]
          : [];
      })
    );
    expect(smallTargets, `${width}px touch targets`).toEqual([]);
  }
  await expect(page.getByTestId("sculpture-stage")).toHaveCSS("touch-action", "pan-y pinch-zoom");
  await expect(page.locator("[data-photo=portrait]")).toHaveCSS("touch-action", "pan-y pinch-zoom");
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewport).not.toMatch(/user-scalable=no|maximum-scale=1(?:,|$)/);
});

test("the fixed sound control never covers the footer navigation", async ({ page }) => {
  await openPortfolio(page);
  const back = page.getByRole("link", { name: "Back to the beginning" });
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    expect(await back.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const hit = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      return hit !== null && (element === hit || element.contains(hit));
    }), `${width}×${height} footer hit target`).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.locator("[data-audio-toggle]").tap();
  await expect(page.locator("[data-audio-toggle]")).toHaveText("Sound on");
  await page.screenshot({ path: test.info().outputPath("mobile-footer-with-sound.png") });
  await back.tap();
  await expect(page).toHaveURL(/#home$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});

test("phone navigation, native role details, and the writing page remain usable", async ({ page }) => {
  await openPortfolio(page);
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: /^Work/ }).tap();
  await expect(page).toHaveURL(/#projects$/);
  await expect(page.locator("#projects")).toBeInViewport();
  const details = page.locator("#work details").first();
  await details.locator("summary").tap();
  await expect(details).toHaveAttribute("open", "");
  await expect(details.locator("p")).toBeVisible();
  await details.locator("summary").tap();
  await expect(details).not.toHaveAttribute("open");
  await expect(page.locator("#contact a[href^='mailto:']")).toHaveCount(2);
  await page.getByRole("link", { name: "Writing", exact: true }).tap();
  await expect(page).toHaveURL(/\/blog\/$/);
  await expect(page.getByRole("heading", { name: "blog", exact: true })).toBeVisible();
  await expectNoOverflow(page, 390);
});

test("phone photo taps work and reduced motion keeps them still", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openPortfolio(page, "#about");
  const portrait = page.locator("[data-photo=portrait]");
  await portrait.tap();
  await expect(portrait).toHaveAttribute("data-raised", "true");
  await expect(portrait).toHaveAttribute("data-dragging", "false");
  await page.locator("#about").screenshot({ path: test.info().outputPath("mobile-about.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByTestId("about-photos")).toHaveAttribute("data-reduced-motion", "true");
  const frame = page.locator("[data-photo=photo-2]");
  const initial = await frame.evaluate((element) => getComputedStyle(element).transform);
  await frame.press("Enter");
  await frame.press("ArrowRight");
  await expect(frame).toHaveAttribute("data-raised", "true");
  await expect(frame).toHaveCSS("transform", initial);
  await expect(page.locator("#home canvas")).toHaveCount(0);
});

test("the touch calendar has legible targets and scrolls inside its own frame", async ({ page }) => {
  await openPortfolio(page, "#github");
  const calendar = page.getByTestId("github-calendar");
  const days = calendar.getByRole("group", { name: "Daily GitHub contributions" });
  const scroller = days.locator("..").locator("..");
  const cells = days.locator("button");
  await expect.poll(() => cells.count()).toBeGreaterThanOrEqual(365);
  const cell = cells.last();
  const bounds = (await cell.boundingBox())!;
  expect(bounds.width).toBeGreaterThanOrEqual(23.9);
  expect(bounds.height).toBeGreaterThanOrEqual(23.9);
  await cell.tap();
  await expect(cell).toHaveAttribute("tabindex", "0");
  await expect(calendar.locator('button[tabindex="0"]')).toHaveCount(1);
  await cell.press("Home");
  await expect(cells.first()).toBeFocused();
  await expect(cells.first()).toBeInViewport();
  await cells.first().press("End");
  await expect(cell).toBeFocused();
  expect(await scroller.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await expectNoOverflow(page, 390);
});

test("native touch gestures scroll over artwork, swipe the calendar, and pinch the ribbon", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Native gesture injection uses the Chromium device protocol.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openPortfolio(page);
  const session = await page.context().newCDPSession(page);
  try {
    for (const selector of ["[data-testid=sculpture-stage]", "[data-photo=portrait]"]) {
      const element = page.locator(selector);
      await element.scrollIntoViewIfNeeded();
      const bounds = (await element.boundingBox())!;
      const x = bounds.x + bounds.width / 2;
      const y = Math.min(700, bounds.y + bounds.height * 0.65);
      const before = await page.evaluate(() => scrollY);
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let step = 1; step <= 8; step++) {
        await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - step * 22 }] });
      }
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 30);
    }
    await expect(page.locator("[data-photo=portrait]")).toHaveAttribute("data-dragging", "false");
    const calendarScroller = page.getByRole("group", { name: "Daily GitHub contributions" }).locator("..").locator("..");
    await calendarScroller.scrollIntoViewIfNeeded();
    await calendarScroller.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
    const offset = await calendarScroller.evaluate((element) => element.scrollLeft);
    const calendarBounds = (await calendarScroller.boundingBox())!;
    const x = calendarBounds.x + 50;
    const y = calendarBounds.y + calendarBounds.height / 2;
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 8; step++) {
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + step * 22, y }] });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => calendarScroller.evaluate((element) => element.scrollLeft)).toBeLessThan(offset - 30);
    await expectNoOverflow(page, 390);
    await page.evaluate(() => scrollTo(0, 0));
    const ribbon = (await page.getByTestId("sculpture-stage").boundingBox())!;
    await session.send("Input.synthesizePinchGesture", {
      x: ribbon.x + ribbon.width / 2,
      y: ribbon.y + ribbon.height / 2,
      scaleFactor: 1.5,
      relativeSpeed: 800,
      gestureSourceType: "touch",
    });
    await expect.poll(() => page.evaluate(() => visualViewport!.scale)).toBeGreaterThan(1.1);
  } finally {
    await session.detach();
  }
});

test("the live ribbon survives portrait-to-landscape rotation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openPortfolio(page);
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-state", "live");
  await page.setViewportSize({ width: 844, height: 390 });
  await expectNoOverflow(page, 844);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-state", "live");
  await expect(page.locator("#home canvas")).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath("mobile-live-ribbon.png") });
});

test("a phone without WebGL still has the ribbon poster and working navigation", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      return ["webgl", "webgl2", "experimental-webgl"].includes(type) ? null : Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openPortfolio(page);
  await expect(page.getByTestId("sculpture-stage")).toHaveAttribute("data-failed", "true");
  await expect(page.getByTestId("sculpture-poster")).toHaveCSS("opacity", "1");
  await page.getByRole("link", { name: "View my work" }).tap();
  await expect(page).toHaveURL(/#projects$/);
});

test("mobile content and native links work without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false, viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3100/");
    await expect(page.locator("[data-project-media]")).toHaveCount(4);
    await expect(page.locator("[data-photo]")).toHaveCount(4);
    await expect(page.locator("[data-audio-toggle]")).toBeDisabled();
    await expect(page.locator("#home canvas")).toHaveCount(0);
    await page.getByRole("link", { name: "View my work" }).tap();
    await expect(page).toHaveURL(/#projects$/);
    const details = page.locator("#work details").first();
    await details.locator("summary").tap();
    await expect(details).toHaveAttribute("open", "");
    await expectNoOverflow(page, 320);
  } finally {
    await context.close();
  }
});

test("phone audio and the mute hint fit enlarged text and respect a saved mute", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-audio-toggle]")).toBeEnabled();
  await page.getByRole("link", { name: "View my work" }).tap();
  await expect(page.locator("[data-audio-toggle]")).toHaveText("Sound on");
  await expect(page.locator("#ambient-mute-hint")).toBeVisible();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addStyleTag({ content: ":root { font-size: 200%; }" });
  for (const selector of ["[data-audio-toggle]", "#ambient-mute-hint"]) {
    const bounds = (await page.locator(selector).boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(568);
  }
  await page.screenshot({ path: test.info().outputPath("mobile-audio-enlarged-text.png") });
  await page.locator("[data-audio-toggle]").tap();
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
  await expect(page.locator("#ambient-mute-hint")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("[data-audio-toggle]")).toBeEnabled();
  await expect(page.locator("[data-audio-toggle]")).toHaveText("Sound off");
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
});
