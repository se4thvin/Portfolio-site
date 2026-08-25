import { DATA } from "@/data/resume";

/**
 * NPC scripts, derived from resume.tsx rather than restating it.
 *
 * This is the structural defence against the two doors drifting apart: a job
 * title cannot say one thing on the resume and something else in the world,
 * because there is only one place it is written down.
 */

type Work = (typeof DATA.work)[number];

const byCompany = (name: string): Work | undefined =>
  DATA.work.find((w) => w.company.toLowerCase().startsWith(name.toLowerCase()));

/** First N sentences of a description, so dialogue pages stay readable. */
function sentences(text: string, from: number, count: number): string {
  const parts = text.match(/[^.!?]+[.!?]+/g) ?? [text];
  return parts.slice(from, from + count).join(" ").trim();
}

function period(w?: Work) {
  if (!w) return "";
  return `${w.start} — ${w.end ?? "Present"}`;
}

export type NpcScript = {
  speaker: string;
  role: string;
  portrait: string;
  pages: string[];
};

const series = byCompany("Series");
const apple = byCompany("Apple");
const coursebite = byCompany("CourseBite");
const vintage = byCompany("Vintage");
const utd = DATA.education[0];

export const NPCS: Record<string, NpcScript> = {
  "series-lead": {
    speaker: series?.company ?? "Series",
    role: series?.title ?? "",
    portrait: "portrait-series-lead",
    pages: [
      `${period(series)} · ${series?.location ?? ""}`,
      sentences(series?.description ?? "", 0, 1),
      sentences(series?.description ?? "", 1, 2),
      "The door's open if you want to see the routing layer.",
    ],
  },
  "apple-mentor": {
    speaker: apple?.company ?? "Apple",
    role: apple?.title ?? "",
    portrait: "portrait-apple-mentor",
    pages: [
      `${period(apple)} · ${apple?.location ?? ""} · ${apple?.badges?.[0] ?? ""}`,
      sentences(apple?.description ?? "", 0, 1),
      sentences(apple?.description ?? "", 1, 1),
      "Head inside — the whiteboard still has the daemon diagrams on it.",
    ],
  },
  "coursebite-cofounder": {
    speaker: coursebite?.company ?? "CourseBite",
    role: coursebite?.title ?? "",
    portrait: "portrait-coursebite-cofounder",
    pages: [
      `${period(coursebite)} · ${coursebite?.location ?? ""}`,
      sentences(coursebite?.description ?? "", 0, 2),
      "This one overlapped with Apple, by the way. Two roles, same year.",
    ],
  },
  "utd-professor": {
    speaker: utd?.school ?? "UT Dallas",
    role: utd?.degree ?? "",
    portrait: "portrait-utd-professor",
    pages: [
      `${utd?.start} — ${utd?.end}`,
      `${utd?.degree}. Computer Science and Finance, which is a stranger combination than it sounds.`,
      `${DATA.skills.slice(0, 8).join(", ")} — and a few more besides.`,
    ],
  },
  "vintage-eng": {
    speaker: vintage?.company ?? "Vintage IT",
    role: vintage?.title ?? "",
    portrait: "portrait-vintage-eng",
    pages: [
      `${period(vintage)} · ${vintage?.location ?? ""}`,
      sentences(vintage?.description ?? "", 0, 2),
    ],
  },
  "series-agent": {
    speaker: "Agent Runtime",
    role: "Series · internal",
    portrait: "portrait-series-agent",
    pages: [
      "Every agent here talks over A2A. Messages in, enrichment out.",
      sentences(series?.description ?? "", 2, 2),
      "Take the artifact on the shelf — it's the routing graph.",
    ],
  },
  "apple-engineer": {
    speaker: "Core OS",
    role: "Apple · internal",
    portrait: "portrait-apple-engineer",
    pages: [
      "On-device inference, four platforms, one framework.",
      sentences(apple?.description ?? "", 2, 2),
      "The rack behind me is what the latency work was for.",
    ],
  },
  "project-demo": {
    speaker: "Projects",
    role: "Selected work",
    portrait: "portrait-project-demo",
    pages: [
      DATA.projects.map((p) => p.title).slice(0, 3).join(" · "),
      DATA.projects[0].description.split(".")[0] + ".",
      DATA.projects[1].description.split(".")[0] + ".",
      "All of them are on the resume side of the site too, with links.",
    ],
  },
};

export const SIGNPOST: NpcScript = {
  speaker: DATA.name,
  role: DATA.location,
  portrait: "portrait-sethvin",
  pages: [
    "Welcome. Every building here is somewhere I actually worked.",
    "Walk up to someone and press E to talk. Magenta doorframes can be entered.",
    "Press N to change the time of day. Escape goes back to the resume.",
  ],
};
