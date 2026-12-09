import { NextResponse } from "next/server";
import { casesFor, isVoteSide } from "@/lib/vote/cases";
import { castVote, ipHashOf, tallies } from "@/lib/vote/server";

// GET ?lang=uk&visitor=…: this browser's votes and the counts for the disputes in that language.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const lang = url.searchParams.get("lang") === "en" ? "en" : "uk";
  const visitor = url.searchParams.get("visitor");
  return NextResponse.json({ tallies: await tallies(casesFor(lang).map((item) => item.id), visitor) });
}

// POST { caseId, side, visitor }: one vote per browser per dispute.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { caseId?: unknown; side?: unknown; visitor?: unknown } | null;
  if (!body || typeof body.caseId !== "string" || !isVoteSide(body.side)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const result = await castVote(body.caseId, body.side, body.visitor, ipHashOf(req));
  if ("error" in result) {
    const status = result.error === "not_found" ? 404 : result.error === "too_many" ? 429 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json(result.tally);
}
