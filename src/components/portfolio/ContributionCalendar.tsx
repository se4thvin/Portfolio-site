"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { calendarLayout, contributionLabel, GITHUB_PROFILE, type ContributionResult } from "@/lib/github-contributions";
import styles from "./GitHubActivity.module.css";

function shortDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  }).format(new Date(value));
}

export function ContributionCalendar({ calendar, source, liveLabel }: ContributionResult & { liveLabel?: string }) {
  const { days } = calendar;
  const [selected, setSelected] = useState(days.length - 1);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const helpId = useId();
  const { offset, weeks, months } = useMemo(() => calendarLayout(days), [days]);
  const labels = useMemo(() => days.map(contributionLabel), [days]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const moves: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
    let next: number;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = days.length - 1;
    else if (event.key in moves) next = Math.max(0, Math.min(days.length - 1, index + moves[event.key]));
    else return;
    event.preventDefault();
    const button = buttons.current[next];
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }

  return (
    <div className={styles.calendar} data-testid="github-calendar" data-source={source}>
      <div className={styles.summary}>
        <p><strong>{calendar.total.toLocaleString("en-US")}</strong><span>contributions in the year shown</span></p>
        <p className={styles.dateRange}>
          <time dateTime={calendar.from}>{shortDate(`${calendar.from}T00:00:00Z`)}</time>
          {" — "}
          <time dateTime={calendar.to}>{shortDate(`${calendar.to}T00:00:00Z`)}</time>
        </p>
      </div>
      <div className={styles.scroller} ref={scroller}>
        <div className={styles.chart} style={{ "--weeks": weeks } as CSSProperties}>
          <div aria-hidden="true" />
          <div className={styles.months} aria-hidden="true">
            {months.map((month) => (
              <span key={`${month.label}-${month.column}`} style={{ gridColumn: month.column + 1 }}>{month.label}</span>
            ))}
          </div>
          <div className={styles.weekdays} aria-hidden="true">
            <span style={{ gridRow: 2 }}>Mon</span>
            <span style={{ gridRow: 4 }}>Wed</span>
            <span style={{ gridRow: 6 }}>Fri</span>
          </div>
          <div
            className={styles.days}
            role="group"
            aria-label="Daily GitHub contributions"
            aria-describedby={helpId}
          >
            {days.map((day, index) => (
              <button
                key={day.date}
                ref={(element) => { buttons.current[index] = element; }}
                type="button"
                className={styles.day}
                data-date={day.date}
                data-count={day.count}
                data-level={day.level}
                style={{ gridColumn: Math.floor((offset + index) / 7) + 1, gridRow: (offset + index) % 7 + 1 }}
                tabIndex={selected === index ? 0 : -1}
                aria-label={labels[index]}
                title={labels[index]}
                onFocus={() => setSelected(index)}
                onClick={() => setSelected(index)}
                onKeyDown={(event) => handleKey(event, index)}
              />
            ))}
          </div>
        </div>
      </div>
      <div className={styles.calendarBottom}>
        <div className={styles.legend} aria-label="Contribution intensity: less to more">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => <i key={level} data-level={level} aria-hidden="true" />)}
          <span>More</span>
        </div>
      </div>
      <span id={helpId} hidden>Arrow keys navigate by day and week; Home and End move to the first and last dates.</span>
      <div className={styles.source}>
        {liveLabel ? (
          <span className={styles.live} data-live=""><i aria-hidden="true" />{liveLabel}</span>
        ) : (
          <span>{source === "snapshot" ? "Saved snapshot" : "Updated"} <time dateTime={calendar.updatedAt}>{shortDate(calendar.updatedAt)}</time></span>
        )}
        <a href={`${GITHUB_PROFILE}?tab=overview`} target="_blank" rel="noopener noreferrer">View on GitHub ↗</a>
      </div>
    </div>
  );
}
