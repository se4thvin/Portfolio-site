import type { Metadata } from "next";

import { DATA } from "@/data/resume";

import WorldClient from "./WorldClient";

export const metadata: Metadata = {
  title: "World",
  description: `Explore ${DATA.name}'s work as a place you can walk around.`,
};

export default function WorldPage() {
  return <WorldClient />;
}
