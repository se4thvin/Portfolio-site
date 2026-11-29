import { expect, test } from "@playwright/test";

test("work comes first, the demo controls are gone, and About has no portrait annotation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await page.locator("#resume-content > section").evaluateAll((sections) => sections.map((section) => section.id)))
    .toEqual(["projects", "work", "about", "education", "contact"]);
  await expect(page.locator("[data-project-media]")).toHaveCount(4);
  await expect(page.locator("[data-study], #projects canvas, #projects input[type=range], #projects [role=radiogroup]")).toHaveCount(0);
  await expect(page.locator("main").getByRole("button", { name: /pause|reset|rotate|enable sculpture/i })).toHaveCount(0);
  await expect(page.getByText(/Drag to rotate|Interactive 3D artwork|Motion on|Motion off|My expertise includes agentic/)).toHaveCount(0);
  await expect(page.locator("#home button")).toHaveCount(11);
  await expect(page.getByTestId("plate-keys").getByRole("button")).toHaveCount(11);
  const photos = page.getByTestId("about-photos");
  await expect(photos.locator("[data-photo]")).toHaveCount(4);
  await expect(photos.locator("img")).toHaveCount(1);
  await expect(photos.locator("[data-placeholder=true]")).toHaveCount(3);
  expect(await page.locator("#about > div").first().innerText()).not.toMatch(/\bSN\b|Dallas|TX/);
  await expect(page.locator("#projects article")).toHaveCount(4);
  await expect(page.getByRole("link", { name: "Visit Series" })).toHaveAttribute("href", "https://series.so");
});

test("photo cards lift, rotate by keyboard, and spring home after a bounded mouse drag", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (/hydration|hydrated/i.test(message.text())) errors.push(message.text()); });
  await page.goto("/#about");
  const photos = page.getByTestId("about-photos");
  const portrait = photos.locator("[data-photo=portrait]");
  await photos.scrollIntoViewIfNeeded();
  await expect(portrait).toBeEnabled();
  await expect(photos).toHaveAttribute("data-reduced-motion", "false");
  await page.mouse.move(0, 0);
  const original = await portrait.evaluate((element) =>
    Array.from(new DOMMatrix(getComputedStyle(element).transform).toFloat64Array())
  );
  const transformDelta = () => portrait.evaluate((element, baseline) => {
    const current = Array.from(new DOMMatrix(getComputedStyle(element).transform).toFloat64Array());
    return Math.max(...current.map((value, index) => Math.abs(value - baseline[index])));
  }, original);
  await portrait.press("ArrowRight");
  await expect(portrait).toHaveAttribute("data-raised", "true");
  await expect.poll(transformDelta).toBeGreaterThan(0.01);
  await portrait.press("Home");
  await expect.poll(transformDelta).toBeLessThan(0.0001);
  await portrait.press("Enter");
  await expect.poll(transformDelta).toBeGreaterThan(0.01);
  await portrait.press("Home");
  await expect.poll(transformDelta).toBeLessThan(0.0001);
  const bounds = (await portrait.boundingBox())!;
  const x = bounds.x + bounds.width * 0.35;
  const y = bounds.y + bounds.height * 0.4;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 65, y + 40, { steps: 8 });
  await expect(portrait).toHaveAttribute("data-dragging", "true");
  expect((await portrait.boundingBox())!.x).toBeGreaterThan(bounds.x + 20);
  await page.mouse.up();
  await page.mouse.move(0, 0);
  await expect(portrait).toHaveAttribute("data-dragging", "false");
  await expect.poll(async () => Math.abs((await portrait.boundingBox())!.x - bounds.x)).toBeLessThan(2);
  await portrait.evaluate((element) => element.blur());
  await page.locator("#about").screenshot({ path: test.info().outputPath("about-desktop.png") });
  expect(errors).toEqual([]);
});

test("existing links have small tactile feedback without losing normal navigation", async ({ page }) => {
  await page.goto("/");
  // A single mouse move is only seen once the page has hydrated; the intro starting proves it has.
  await expect(page.locator("#home")).not.toHaveAttribute("data-intro", "pending");
  const link = page.getByRole("link", { name: "View my work" });
  const bounds = (await link.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width * 0.8, bounds.y + bounds.height * 0.75);
  await expect.poll(() => link.evaluate((element) => {
    const transform = new DOMMatrix(getComputedStyle(element).transform);
    return Math.hypot(transform.m41, transform.m42);
  })).toBeGreaterThan(0.5);
  expect(await link.evaluate((element) => {
    const transform = new DOMMatrix(getComputedStyle(element).transform);
    return Math.hypot(transform.m41, transform.m42);
  })).toBeLessThan(6);
  await page.mouse.move(0, 0);
  await expect.poll(() => link.evaluate((element) => {
    const transform = new DOMMatrix(getComputedStyle(element).transform);
    return Math.hypot(transform.m41, transform.m42);
  })).toBeLessThan(0.1);
  await link.click();
  await expect(page).toHaveURL(/#projects$/);
});

test("reduced motion keeps cards still but lets them be brought to the front", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#about");
  const photos = page.getByTestId("about-photos");
  const card = photos.locator("[data-photo=photo-2]");
  await expect(card).toBeEnabled();
  const initial = await card.evaluate((element) => getComputedStyle(element).transform);
  await card.press("Enter");
  await card.press("ArrowRight");
  await expect(card).toHaveAttribute("data-raised", "true");
  await expect(card).toHaveCSS("transform", initial);
  await expect(page.getByTestId("name-intro")).toHaveCount(0);
  await expect(page.getByTestId("plate-stage")).not.toHaveAttribute("data-state", "off");
});

test("supporting type and the collage fit compact widths and enlarged text", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/");
  const featureBody = page.locator("#projects article").first().locator("p").filter({ hasText: "As a Founding Engineer" });
  await expect(featureBody).toHaveCSS("font-size", "15px");
  await expect(page.locator("#skills h3").first()).toHaveCSS("font-size", "14px");
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px`).toBeLessThanOrEqual(1);
    for (const element of await page.locator("[data-project-media], [data-photo]").all()) {
      const bounds = (await element.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width + 1);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#about").screenshot({ path: test.info().outputPath("about-phone.png") });
  await page.addStyleTag({ content: ":root { font-size: 200%; }" });
  await expect(featureBody).toHaveCSS("font-size", "30px");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test("phone photo taps work without capturing vertical swipes", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3100/#about");
    const portrait = page.locator("[data-photo=portrait]");
    await expect(portrait).toBeEnabled();
    await portrait.tap();
    await expect(portrait).toHaveAttribute("data-raised", "true");
    await expect(portrait).toHaveCSS("touch-action", "pan-y pinch-zoom");
    await page.waitForTimeout(200);
    const bounds = (await portrait.boundingBox())!;
    const x = bounds.x + bounds.width * 0.5;
    const y = Math.min(650, bounds.y + bounds.height * 0.65);
    const before = await page.evaluate(() => scrollY);
    const session = await context.newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 8; step++) {
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - step * 22 }] });
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 30);
    await expect(portrait).toHaveAttribute("data-dragging", "false");
    await session.detach();
    await page.locator("#about").screenshot({ path: test.info().outputPath("about-phone-interactive.png") });
  } finally {
    await context.close();
  }
});

test("work placeholders, photos, and links remain available without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3100/");
    await expect(page.locator("[data-project-media]")).toHaveCount(4);
    await expect(page.getByTestId("about-photos").locator("[data-photo]")).toHaveCount(4);
    const portrait = page.locator("[data-photo=portrait]");
    await expect(portrait).toBeDisabled();
    await portrait.scrollIntoViewIfNeeded();
    await expect.poll(() => portrait.locator("img").evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole("link", { name: "Spotify data visualizer" })).toHaveAttribute("href", "https://github.com/se4thvin/Python-Data-Visualizer");
    await expect(page.locator("canvas")).toHaveCount(0);
  } finally {
    await context.close();
  }
});
