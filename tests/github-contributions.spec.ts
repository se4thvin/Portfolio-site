import { expect, test } from "@playwright/test";
import snapshot from "../src/data/github-contributions.json";
import {
  calendarLayout,
  contributionLabel,
  parseContributionCalendar,
  validateCalendar,
  withCalendarFallback,
} from "../src/lib/github-contributions";

function markup() {
  return `
    <h2 class="summary" id="js-contribution-activity-description">
      ${snapshot.total.toLocaleString("en-US")} contributions in the last year
    </h2>
    <table>${snapshot.days.slice().reverse().map((day) => `
      <td data-level='${day.level}' id='day-${day.date}' data-date='${day.date}'></td>
      <tool-tip class="tooltip" for='day-${day.date}'>${day.count || "No"} ${day.count === 1 ? "contribution" : "contributions"} on this date.</tool-tip>
    `).join("")}</table>`;
}

test("the saved GitHub data has a complete year of real dated counts", () => {
  expect(snapshot.source).toBe("https://github.com/users/se4thvin/contributions");
  expect(snapshot.username).toBe("se4thvin");
  expect(validateCalendar(snapshot)).toBe(snapshot);
  expect(snapshot.total).toBe(3023);
  expect(snapshot.days).toHaveLength(369);
  expect(snapshot.days.reduce((sum, day) => sum + day.count, 0)).toBe(snapshot.total);
});

test("calendar parsing matches dates to counts independent of HTML attribute order", () => {
  const calendar = parseContributionCalendar(markup(), snapshot.updatedAt);
  expect(calendar.days).toEqual(snapshot.days);
  expect(calendar.total).toBe(snapshot.total);
  expect(calendar.from).toBe(snapshot.from);
  expect(calendar.to).toBe(snapshot.to);
});

test("unrecognized or incomplete GitHub responses are rejected rather than invented", () => {
  expect(() => parseContributionCalendar("<html>Rate limited</html>")).toThrow();
  expect(() => parseContributionCalendar(markup().replace(/<tool-tip[^>]*>.*?<\/tool-tip>/, ""))).toThrow();
  expect(() => parseContributionCalendar(markup().replace("3,023 contributions", "3,024 contributions"))).toThrow();
  expect(() => parseContributionCalendar(markup().replace("data-level='0'", "data-level='9'"))).toThrow();
  expect(() => parseContributionCalendar(markup().replace("2025-09-28", "2025-02-30"))).toThrow();
  expect(() => validateCalendar({ ...snapshot, days: snapshot.days.slice(1) })).toThrow();
  const duplicate = structuredClone(snapshot);
  duplicate.days[2] = duplicate.days[1];
  expect(() => validateCalendar(duplicate)).toThrow();
});

test("fetch failures and invalid refreshes use the dated snapshot without changing its counts", async () => {
  const failed = await withCalendarFallback(async () => { throw new Error("Unavailable"); }, snapshot);
  expect(failed).toEqual({ calendar: snapshot, source: "snapshot" });
  const invalid = await withCalendarFallback(async () => ({ ...snapshot, total: -1 }), snapshot);
  expect(invalid).toEqual(failed);
  const live = await withCalendarFallback(async () => snapshot, snapshot);
  expect(live).toEqual({ calendar: snapshot, source: "github" });
});

test("calendar placement and date labels remain consistent across the new year", () => {
  const layout = calendarLayout(snapshot.days);
  expect(layout.weeks).toBe(53);
  expect(layout.offset).toBe(0);
  expect(layout.months.some((month) => month.label === "Jan")).toBe(true);
  expect(contributionLabel({ date: "2026-01-01", count: 1, level: 1 })).toBe("1 contribution on January 1, 2026");
  expect(contributionLabel({ date: "2026-01-01", count: 0, level: 0 })).toBe("0 contributions on January 1, 2026");
});

test("the portfolio graph supports date inspection and a single keyboard tab stop", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#github");
  const calendar = page.locator('[data-testid="github-calendar"]:visible');
  await expect(calendar).toHaveCount(1);
  const cells = calendar.locator("button[data-date]");
  await expect.poll(() => cells.count()).toBeGreaterThanOrEqual(365);
  await expect(calendar.locator('button[tabindex="0"]')).toHaveCount(1);
  const total = await cells.evaluateAll((elements) => elements.reduce((sum, element) => sum + Number((element as HTMLElement).dataset.count), 0));
  await expect(calendar.locator("strong")).toHaveText(total.toLocaleString("en-US"));

  const last = cells.last();
  await last.focus();
  await last.press("ArrowLeft");
  const previousWeek = cells.nth(await cells.count() - 8);
  await expect(previousWeek).toBeFocused();
  await expect(previousWeek).toHaveAttribute("title", (await previousWeek.getAttribute("aria-label"))!);
  await previousWeek.press("Home");
  await expect(cells.first()).toBeFocused();
  await cells.first().press("End");
  await expect(last).toBeFocused();
  const sample = cells.nth(100);
  await sample.hover();
  await expect(sample).toHaveAttribute("title", (await sample.getAttribute("aria-label"))!);
  await expect(calendar.locator('[aria-live="polite"]')).toHaveCount(0);
  await expect(calendar).not.toContainText("Hover or select a day.");
  await expect(calendar).not.toContainText("0 contributions on October 1, 2026");
  await expect(page.getByRole("link", { name: "Marketplace infringement scanner" })).toHaveAttribute("href", "https://github.com/se4thvin/comfrt-infringement-scan");
  await expect(page.getByRole("link", { name: "Subscription payment service" })).toHaveAttribute("href", "https://github.com/se4thvin/payment-service");
  await expect(page.getByRole("link", { name: "context-handoff" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "task-reports" })).toHaveCount(0);
});

test("the calendar scrolls within its own frame on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#github");
  const calendar = page.locator('[data-testid="github-calendar"]:visible');
  await expect(calendar).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  const last = calendar.locator("button[data-date]").last();
  await last.focus();
  await last.press("Home");
  await expect(calendar.locator("button[data-date]").first()).toBeFocused();
  await expect(calendar.locator("button[data-date]").first()).toBeInViewport();
});

test("the dated contribution graph is still visible without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:3100/#github");
    const calendar = page.locator('[data-testid="github-calendar"]:visible');
    await expect(calendar).toHaveCount(1);
    await expect(calendar.locator("strong")).toHaveText(/\d/);
    await expect.poll(() => calendar.locator("button[data-date]").count()).toBeGreaterThanOrEqual(365);
    await expect(calendar.getByRole("link", { name: "View on GitHub" })).toHaveAttribute("href", "https://github.com/se4thvin?tab=overview");
  } finally {
    await context.close();
  }
});

test("the live endpoint returns a valid calendar that the page can refresh from", async ({ request }) => {
  const response = await request.get("/api/github-contributions/");
  expect(response.ok()).toBe(true);
  const body = await response.json();
  expect(["github", "snapshot"]).toContain(body.source);
  expect(body.calendar.days.length).toBeGreaterThanOrEqual(365);
  expect(body.calendar.days.reduce((sum: number, day: { count: number }) => sum + day.count, 0)).toBe(body.calendar.total);
});
