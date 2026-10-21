import { expect, test, type Page } from "@playwright/test";

test.use({
  reducedMotion: "reduce",
  // Trace snapshots evaluate the DOM with user activation and would unlock autoplay.
  trace: "off",
  launchOptions: {
    args: [
      "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
      "--autoplay-policy=document-user-activation-required",
      "--disable-features=PreloadMediaEngagementData,MediaEngagementBypassAutoplayPolicies",
    ],
  },
});

async function openWithBlockedAutoplay(page: Page) {
  await page.addInitScript(() => {
    const resume = AudioContext.prototype.resume;
    AudioContext.prototype.resume = function () {
      (window as typeof window & { __autoplayContext: AudioContext }).__autoplayContext = this;
      return resume.call(this);
    };
  });
  await page.goto("http://127.0.0.1:3100/");
  const session = await page.context().newCDPSession(page);
  try {
    // Playwright's ordinary DOM evaluation grants activation. Observe startup without it.
    await expect.poll(async () => {
      const { result } = await session.send("Runtime.evaluate", {
        userGesture: false,
        returnByValue: true,
        expression: `JSON.stringify({
          context: window.__autoplayContext?.state,
          playback: document.querySelector('[data-audio-player]')?.dataset.playback,
          paused: document.querySelector('audio')?.paused,
          time: document.querySelector('audio')?.currentTime,
          activated: navigator.userActivation.hasBeenActive
        })`,
      });
      return JSON.parse(result.value as string);
    }).toEqual({ context: "suspended", playback: "waiting", paused: true, time: 0, activated: false });
  } finally {
    await session.detach();
  }
}
test("the first phone tap starts the real track without claiming earlier playback", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await openWithBlockedAutoplay(page);
    await expect(page.getByRole("button", { name: "Disable automatic ambient sound" })).toHaveText("Sound ready");
    await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
    await expect(page.locator("#ambient-mute-hint")).toHaveCount(0);
    await expect(page.getByText("Sound is unavailable right now.")).toHaveCount(0);
    await page.getByRole("link", { name: "View my work" }).tap();
    await expect(page).toHaveURL(/#projects$/);
    await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
    await expect.poll(() => page.locator("#home audio").evaluate((element) => (element as HTMLAudioElement).currentTime)).toBeGreaterThan(0.1);
    await expect(page.locator("#ambient-mute-hint")).toBeInViewport();
    await page.getByRole("button", { name: "Mute ambient sound" }).tap();
    await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
  } finally {
    await context.close();
  }
});

test("the first keyboard interaction can start music", async ({ page }) => {
  await openWithBlockedAutoplay(page);
  await expect(page.getByRole("button", { name: "Disable automatic ambient sound" })).toHaveText("Sound ready");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Mute ambient sound" })).toContainText("Sound on");
  await page.keyboard.press("Escape");
  await expect(page.locator("#ambient-mute-hint")).toHaveCount(0);
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", false);
});

test("muting before permission is granted cancels the first-interaction fallback", async ({ page }) => {
  await openWithBlockedAutoplay(page);
  await expect(page.getByRole("button", { name: "Disable automatic ambient sound" })).toHaveText("Sound ready");
  await page.getByRole("button", { name: "Disable automatic ambient sound" }).click();
  await expect(page.getByRole("button", { name: "Turn on ambient sound" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("link", { name: "View my work" }).click();
  await page.keyboard.press("Tab");
  await expect(page.locator("#home audio")).toHaveJSProperty("paused", true);
  await expect(page.locator("[data-audio-player]")).toHaveAttribute("data-playback", "off");
  await expect(page.locator("#ambient-mute-hint")).toHaveCount(0);
});
