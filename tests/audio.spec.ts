import { expect, test, type Page } from "@playwright/test";

const AUDIO_PATH = "/background-music.mp3";
type AudioState = Window & { __ambientContext: AudioContext; __ambientGain: GainNode; __ambientAnalyser: AnalyserNode };
test.use({
  launchOptions: {
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"],
  },
});

// A silent PCM fixture verifies the player without substituting a production track.
function silentAudio() {
  const samples = 16_000;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(8_000, 24);
  buffer.writeUInt32LE(16_000, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples * 2, 40);
  return buffer;
}

async function prepareAudio(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const original = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const gain = original.call(this);
      const state = window as unknown as AudioState;
      state.__ambientContext = this;
      state.__ambientGain = gain;
      return gain;
    };
  });
}

test("the actual background music autoplays, produces audio, advances, and loops", async ({ page, request }) => {
  const response = await request.get(AUDIO_PATH, { headers: { Range: "bytes=0-1023" } });
  expect([200, 206]).toContain(response.status());
  expect(response.headers()["content-type"]).toMatch(/^audio\//);
  expect((await response.body()).length).toBeGreaterThanOrEqual(1024);
  await prepareAudio(page);
  let requests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === AUDIO_PATH) requests++;
  });
  await page.goto("/");
  const audio = page.locator("#home audio");
  await expect(audio).toHaveAttribute("src", AUDIO_PATH);
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  expect(requests).toBeGreaterThan(0);
  await expect(page.locator("#ambient-mute-hint")).toHaveText("Prefer quiet? Mute here.");
  await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0.1);
  expect(await audio.evaluate((element) => (element as HTMLAudioElement).duration)).toBeGreaterThan(100);
  await page.evaluate(() => {
    const state = window as unknown as AudioState;
    state.__ambientAnalyser = state.__ambientContext.createAnalyser();
    state.__ambientGain.connect(state.__ambientAnalyser);
  });
  await expect.poll(() => page.evaluate(() => {
    const analyser = (window as unknown as AudioState).__ambientAnalyser;
    const samples = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(samples);
    return Math.max(...samples.map(Math.abs));
  })).toBeGreaterThan(0.00001);
  await audio.evaluate((element) => {
    const media = element as HTMLAudioElement;
    media.currentTime = media.duration - 0.2;
  });
  await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeLessThan(2);
  await page.getByRole("button", { name: "Mute ambient sound" }).click();
  await expect(audio).toHaveJSProperty("paused", true);
  await expect(page.locator("#ambient-mute-hint")).toHaveCount(0);
  expect(await audio.evaluate((element) => (element as HTMLAudioElement).error)).toBeNull();
});
test("a phone can mute the real default-on track with one tap", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3100/");
    await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
    await expect.poll(() => page.locator("#home audio").evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0.1);
    await page.getByRole("button", { name: "Mute ambient sound" }).tap();
    await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
  } finally {
    await context.close();
  }
});

test("default-on audio fades to a low gain, loops, and stays controllable in lower sections", async ({ page }) => {
  await prepareAudio(page);
  let requests = 0;
  await page.route((url) => decodeURIComponent(url.pathname) === AUDIO_PATH, async (route) => {
    requests++;
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() });
  });
  await page.goto("/");
  const audio = page.locator("#home audio");
  await expect(audio).toHaveAttribute("preload", "none");
  const mute = page.getByRole("button", { name: "Mute ambient sound" });
  await expect(mute).toContainText("Sound on");
  expect(requests).toBeGreaterThan(0);
  await expect(audio).toHaveJSProperty("paused", false);
  await expect(audio).toHaveJSProperty("loop", true);
  await expect.poll(() => page.evaluate(() => (window as unknown as AudioState).__ambientGain.gain.value)).toBeCloseTo(0.1, 3);
  await audio.evaluate((element) => { (element as HTMLAudioElement).currentTime = 1.9; });
  await expect.poll(() => audio.evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeLessThan(1.5);
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await expect(mute).toBeInViewport();
  await mute.click();
  await expect(audio).toHaveJSProperty("paused", true);
  await expect(page.getByRole("button", { name: "Turn on ambient sound" })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => (window as unknown as AudioState).__ambientContext.state)).toBe("suspended");
  expect(await page.evaluate(() => (window as unknown as AudioState).__ambientGain.gain.value)).toBe(0);
});

test("hiding the page stops sound and returning does not restart it", async ({ page }) => {
  await prepareAudio(page);
  await page.route((url) => decodeURIComponent(url.pathname) === AUDIO_PATH, (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() })
  );
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByRole("button", { name: "Turn on ambient sound" })).toHaveAttribute("aria-pressed", "false");
});

test("a missing recording fails quietly and can be retried once available", async ({ page }) => {
  await prepareAudio(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let available = false;
  await page.route((url) => decodeURIComponent(url.pathname) === AUDIO_PATH, (route) =>
    available
      ? route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() })
      : route.fulfill({ status: 404, body: "Not found" })
  );
  await page.goto("/");
  await expect(page.getByText("Sound is unavailable right now.")).toBeVisible();
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
  available = true;
  await page.getByRole("button", { name: "Retry ambient sound" }).click();
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  expect(errors).toEqual([]);
});

test("cancelling a pending audio request cannot start playback later", async ({ page }) => {
  await prepareAudio(page);
  let requested = false;
  let served = false;
  let releaseResponse!: () => void;
  const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });
  await page.route((url) => decodeURIComponent(url.pathname) === AUDIO_PATH, async (route) => {
    requested = true;
    await responseGate;
    await route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() });
    served = true;
  });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect.poll(() => requested).toBe(true);
    await page.getByRole("button", { name: "Disable automatic ambient sound" }).click();
  } finally {
    releaseResponse();
  }
  await expect.poll(() => served).toBe(true);
  await page.waitForTimeout(200);
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
  await expect(page.getByRole("button", { name: "Turn on ambient sound" })).toHaveAttribute("aria-pressed", "false");
});

test("leaving the homepage releases the audio context", async ({ page }) => {
  await prepareAudio(page);
  await page.route((url) => decodeURIComponent(url.pathname) === AUDIO_PATH, (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() })
  );
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  await page.getByRole("link", { name: "Writing" }).click();
  await expect(page).toHaveURL(/\/blog\/$/);
  await expect.poll(() => page.evaluate(() => (window as unknown as AudioState).__ambientContext.state)).toBe("closed");
});

test("an explicit mute is remembered on reload and later interactions do not undo it", async ({ page }) => {
  await prepareAudio(page);
  let requests = 0;
  await page.route((url) => url.pathname === AUDIO_PATH, (route) => {
    requests++;
    return route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() });
  });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  await page.getByRole("button", { name: "Mute ambient sound" }).click();
  expect(await page.evaluate(() => localStorage.getItem("portfolio-sound"))).toBe("off");
  requests = 0;
  await page.reload();
  await expect(page.getByRole("button", { name: "Turn on ambient sound" })).toBeEnabled();
  await page.getByRole("link", { name: "View my work" }).click();
  await page.keyboard.press("Tab");
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
  await expect(page.locator("[data-audio-player]")).toHaveAttribute("data-playback", "off");
  expect(requests).toBe(0);
  await page.getByRole("button", { name: "Turn on ambient sound" }).click();
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  expect(await page.evaluate(() => localStorage.getItem("portfolio-sound"))).toBe("on");
});

test("the mute callout fits a narrow phone, does not intercept input, and dismisses itself", async ({ page }) => {
  await prepareAudio(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route((url) => url.pathname === AUDIO_PATH, (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() })
  );
  await page.goto("/");
  const hint = page.locator("#ambient-mute-hint");
  const mute = page.getByRole("button", { name: "Mute ambient sound" });
  await expect(hint).toBeVisible();
  await expect(hint).toHaveCSS("pointer-events", "none");
  for (const element of [hint, mute]) {
    const bounds = (await element.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(568);
  }
  expect((await mute.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.screenshot({ path: test.info().outputPath("default-audio-callout-phone.png") });
  await expect(hint).toHaveCount(0, { timeout: 10_000 });
  await expect(mute).toContainText("Sound on");
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", false);
});

test("audio interruption updates the toggle and does not silently restart", async ({ page }) => {
  await prepareAudio(page);
  await page.route((url) => url.pathname === AUDIO_PATH, (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() })
  );
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  await page.evaluate(() => (window as unknown as AudioState).__ambientContext.suspend());
  await expect(page.getByRole("button", { name: "Turn on ambient sound" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("link", { name: "View my work" }).click();
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
});

test("default playback and mute still work when browser storage is unavailable", async ({ page }) => {
  await prepareAudio(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() { throw new DOMException("Storage is unavailable", "SecurityError"); },
    });
  });
  await page.route((url) => url.pathname === AUDIO_PATH, (route) =>
    route.fulfill({ status: 200, contentType: "audio/wav", body: silentAudio() })
  );
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  await page.getByRole("button", { name: "Mute ambient sound" }).click();
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
});

