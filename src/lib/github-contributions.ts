export const GITHUB_PROFILE = "https://github.com/se4thvin";
export const GITHUB_CONTRIBUTIONS = "https://github.com/users/se4thvin/contributions";
const DAY_MS = 86_400_000;
const contributionDate = new Intl.DateTimeFormat("en-US", {
  month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
});

export type ContributionDay = { date: string; count: number; level: number };
export type ContributionCalendarData = {
  from: string;
  to: string;
  total: number;
  updatedAt: string;
  days: ContributionDay[];
};
export type ContributionResult = {
  calendar: ContributionCalendarData;
  source: "github" | "snapshot";
};

function validDate(value: string) {
  const time = Date.parse(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function validateCalendar(calendar: ContributionCalendarData) {
  if (
    calendar.days.length < 365 || calendar.days.length > 372 ||
    !Number.isSafeInteger(calendar.total) || calendar.total < 0 ||
    !Number.isFinite(Date.parse(calendar.updatedAt)) ||
    calendar.from !== calendar.days[0].date ||
    calendar.to !== calendar.days[calendar.days.length - 1].date
  ) throw new Error("Incomplete contribution calendar.");

  let sum = 0;
  for (const [index, day] of calendar.days.entries()) {
    if (
      !validDate(day.date) ||
      !Number.isSafeInteger(day.count) || day.count < 0 ||
      !Number.isInteger(day.level) || day.level < 0 || day.level > 4 ||
      (day.count === 0) !== (day.level === 0) ||
      (index > 0 && Date.parse(day.date) - Date.parse(calendar.days[index - 1].date) !== DAY_MS)
    ) throw new Error("Invalid contribution day.");
    sum += day.count;
  }
  if (sum !== calendar.total) throw new Error("Contribution totals do not match.");
  return calendar;
}

function attribute(attributes: string, name: string) {
  const match = attributes.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"));
  return match?.[1] ?? match?.[2];
}

export function parseContributionCalendar(html: string, updatedAt = new Date().toISOString()) {
  if (html.length > 1_000_000) throw new Error("Unexpected contribution response.");
  const heading = Array.from(html.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi))
    .find((match) => attribute(match[1], "id") === "js-contribution-activity-description");
  const totalMatch = heading?.[2].replace(/<[^>]*>/g, " ").match(/([\d,]+)\s+contributions?\s+in the last year/i);
  if (!totalMatch) throw new Error("Contribution summary is unavailable.");

  const counts = new Map<string, number>();
  for (const match of html.matchAll(/<tool-tip\b([^>]*)>([\s\S]*?)<\/tool-tip>/gi)) {
    const id = attribute(match[1], "for");
    const count = match[2].replace(/<[^>]*>/g, " ").match(/^\s*(No|\d[\d,]*)\s+contributions?\b/i);
    if (id && count) counts.set(id, count[1].toLowerCase() === "no" ? 0 : Number(count[1].replace(/,/g, "")));
  }
  const days: ContributionDay[] = [];
  for (const match of html.matchAll(/<td\b([^>]*)>/gi)) {
    const date = attribute(match[1], "data-date");
    if (!date) continue;
    const count = counts.get(attribute(match[1], "id") ?? "");
    const level = attribute(match[1], "data-level");
    if (count === undefined || level === undefined || !/^[0-4]$/.test(level)) {
      throw new Error("A contribution day is missing its count or level.");
    }
    days.push({ date, count, level: Number(level) });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return validateCalendar({
    from: days[0]?.date ?? "",
    to: days[days.length - 1]?.date ?? "",
    total: Number(totalMatch[1].replace(/,/g, "")),
    updatedAt,
    days,
  });
}

export async function withCalendarFallback(
  refresh: () => Promise<ContributionCalendarData>,
  snapshot: ContributionCalendarData,
): Promise<ContributionResult> {
  try {
    return { calendar: validateCalendar(await refresh()), source: "github" };
  } catch {
    return { calendar: validateCalendar(snapshot), source: "snapshot" };
  }
}

export function calendarLayout(days: ContributionDay[]) {
  const offset = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const weeks = Math.ceil((offset + days.length) / 7);
  const formatter = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
  const months: { label: string; column: number }[] = [];
  days.forEach((day, index) => {
    if (index !== 0 && !day.date.endsWith("-01")) return;
    const column = Math.floor((offset + index) / 7);
    if (column > weeks - 3) return;
    const last = months[months.length - 1];
    const month = { label: formatter.format(new Date(`${day.date}T00:00:00Z`)), column };
    if (last && column - last.column < 3) months[months.length - 1] = month;
    else months.push(month);
  });
  return { offset, weeks, months };
}

export function contributionLabel(day: ContributionDay) {
  const date = contributionDate.format(new Date(`${day.date}T00:00:00Z`));
  return `${day.count.toLocaleString("en-US")} ${day.count === 1 ? "contribution" : "contributions"} on ${date}`;
}
