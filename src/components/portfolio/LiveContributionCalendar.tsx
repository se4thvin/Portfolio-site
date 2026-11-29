"use client";

import { useEffect, useRef, useState } from "react";
import { validateCalendar, type ContributionResult } from "@/lib/github-contributions";
import { ContributionCalendar } from "./ContributionCalendar";

const REFRESH_MS = 5 * 60_000;
const ENDPOINT = "/api/github-contributions/";

function sameCalendar(a: ContributionResult, b: ContributionResult) {
  return a.source === b.source && a.calendar.total === b.calendar.total && a.calendar.to === b.calendar.to &&
    a.calendar.days.every((day, index) => day.count === b.calendar.days[index]?.count);
}

/* Keeps the server-rendered calendar, then refreshes it from GitHub while the page is open. */
export function LiveContributionCalendar(initial: ContributionResult) {
  const [result, setResult] = useState(initial);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [, tick] = useState(0);
  const lastCheck = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let controller: AbortController | undefined;
    async function refresh() {
      if (document.hidden) return;
      lastCheck.current = Date.now();
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await fetch(ENDPOINT, { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const next = await response.json() as ContributionResult;
        if (next.source !== "github") return;
        validateCalendar(next.calendar);
        if (cancelled) return;
        setCheckedAt(Date.now());
        setResult((previous) => sameCalendar(previous, next) ? previous : next);
      } catch {
        // Keep showing what we have; the next interval tries again.
      }
    }
    const onVisible = () => { if (!document.hidden && Date.now() - lastCheck.current > 60_000) void refresh(); };
    const idle = window.setTimeout(refresh, 1500);
    const interval = window.setInterval(refresh, REFRESH_MS);
    const clock = window.setInterval(() => tick((n) => n + 1), 30_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      controller?.abort();
      window.clearTimeout(idle); window.clearInterval(interval); window.clearInterval(clock);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  let liveLabel: string | undefined;
  if (checkedAt) {
    const minutes = Math.floor((Date.now() - checkedAt) / 60_000);
    liveLabel = minutes < 1 ? "Live from GitHub · checked just now" : `Live from GitHub · checked ${minutes} min ago`;
  }

  // A new day shifts every cell, so remount to reset selection and scroll to the latest week.
  return <ContributionCalendar key={result.calendar.to} {...result} liveLabel={liveLabel} />;
}
