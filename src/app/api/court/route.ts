import { NextResponse } from "next/server";
import { findCourtCase, isAnnounced, isCourtSide } from "@/lib/court/cases";
import { courtState } from "@/lib/court/server";
import { ipHashOf, isVisitorId, recordVote } from "@/lib/vote/server";

const DEV = process.env.NODE_ENV === "development";

// «?ruling=4-7» shows the ruling with these made-up juror votes, on a local dev server only.
function sampleOf(req: Request) {
  const match = DEV ? new URL(req.url).searchParams.get("ruling")?.match(/^(\d{1,3})-(\d{1,3})$/) : null;
  return match ? { A: Number(match[1]), B: Number(match[2]) } : null;
}

// GET ?case=lottery&visitor=…: this browser's vote and the counts; who won only once the verdict is announced.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const visitor = params.get("visitor");
  const item = findCourtCase(params.get("case"));
  if (!item) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(await courtState(item, isVisitorId(visitor) ? visitor : null, sampleOf(req)));
}

// POST { case, side, visitor }: one vote per browser in each case. A vote after the announcement is
// kept too, so that the browser sees it next time, but the count leaves it out.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { case?: unknown; side?: unknown; visitor?: unknown } | null;
  const item = findCourtCase(body?.case);
  if (!body || !item || !isCourtSide(body.side) || !isVisitorId(body.visitor)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  // A local dev server shares the live database: trying the page out must not add votes to a real count.
  if (DEV) {
    const sample = sampleOf(req);
    return NextResponse.json({ ...(await courtState(item, null, sample)), mine: body.side, late: Boolean(sample) || isAnnounced(item) });
  }
  const error = await recordVote(item.id, body.side, body.visitor, ipHashOf(req));
  if (error) return NextResponse.json({ error }, { status: error === "too_many" ? 429 : 500 });
  return NextResponse.json(await courtState(item, body.visitor));
}
