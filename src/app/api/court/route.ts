import { NextResponse } from "next/server";
import { courtCaseFor, isCourtSide } from "@/lib/court/cases";
import { courtState } from "@/lib/court/server";
import { ipHashOf, isVisitorId, recordVote } from "@/lib/vote/server";

// GET ?lang=uk&visitor=…: this browser's vote and the counts, without who is ahead.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const visitor = params.get("visitor");
  return NextResponse.json(await courtState(courtCaseFor(params.get("lang")).id, isVisitorId(visitor) ? visitor : null));
}

// POST { lang, side, visitor }: one vote per browser in each language's sitting.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { lang?: unknown; side?: unknown; visitor?: unknown } | null;
  if (!body || !isCourtSide(body.side) || !isVisitorId(body.visitor) || (body.lang !== "uk" && body.lang !== "en")) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const { id } = courtCaseFor(body.lang);
  // A local dev server shares the live database: trying the page out must not add votes to a real count.
  if (process.env.NODE_ENV === "development") {
    return NextResponse.json({ ...(await courtState(id, null)), mine: body.side });
  }
  const error = await recordVote(id, body.side, body.visitor, ipHashOf(req));
  if (error) return NextResponse.json({ error }, { status: error === "too_many" ? 429 : 500 });
  return NextResponse.json(await courtState(id, body.visitor));
}
