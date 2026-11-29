import { getGitHubContributions } from "@/lib/github-contributions.server";

// The calendar is fetched from GitHub at most every five minutes (see github-contributions.server.ts);
// browsers poll this route so an open page picks up new contributions without a reload.
export const dynamic = "force-dynamic";

export async function GET() {
  const result = await getGitHubContributions();
  return Response.json(result, {
    headers: {
      "Cache-Control": result.source === "github"
        ? "public, max-age=0, s-maxage=120, stale-while-revalidate=300"
        : "no-store",
    },
  });
}
