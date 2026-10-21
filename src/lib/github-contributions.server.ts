import { unstable_cache } from "next/cache";
import snapshot from "@/data/github-contributions.json";
import { GITHUB_CONTRIBUTIONS, parseContributionCalendar, validateCalendar, withCalendarFallback } from "./github-contributions";

export const contributionSnapshot = validateCalendar(snapshot);

const refreshCalendar = unstable_cache(async () => {
  const response = await fetch(GITHUB_CONTRIBUTIONS, {
    headers: {
      Accept: "text/html",
      "Accept-Language": "en-US",
      "User-Agent": "sethvin-portfolio",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
    throw new Error("GitHub contributions are unavailable.");
  }
  return parseContributionCalendar(await response.text());
}, ["se4thvin-contribution-calendar-v1"], { revalidate: 3600 });

export function getGitHubContributions() {
  return withCalendarFallback(refreshCalendar, contributionSnapshot);
}
