import { NextResponse } from "next/server";
import { COURT_CASE, isCourtSide } from "@/lib/court/cases";
import { courtState } from "@/lib/court/server";
import { ipHashOf, isVisitorId, recordVote } from "@/lib/vote/server";

// GET ?visitor=…: this browser's vote and the counts, without who is ahead.
export async function GET(req: Request) {
  const visitor = new URL(req.url).searchParams.get("visitor");
  return NextResponse.json(await courtState(isVisitorId(visitor) ? visitor : null));
}

// POST { side, visitor }: one vote per browser.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { side?: unknown; visitor?: unknown } | null;
  if (!body || !isCourtSide(body.side) || !isVisitorId(body.visitor)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  // A local dev server shares the live database: trying the page out must not add votes to a real count.
  if (process.env.NODE_ENV === "development") {
    return NextResponse.json({ ...(await courtState(null)), mine: body.side });
  }
  const error = await recordVote(COURT_CASE.id, body.side, body.visitor, ipHashOf(req));
  if (error) return NextResponse.json({ error }, { status: error === "too_many" ? 429 : 500 });
  return NextResponse.json(await courtState(body.visitor));
}
