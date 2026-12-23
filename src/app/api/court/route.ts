import { NextResponse } from "next/server";
import { courtCaseFor, isCourtSide } from "@/lib/court/cases";
import { courtState } from "@/lib/court/server";
import { ipHashOf, isVisitorId, recordVote } from "@/lib/vote/server";

const DEV = process.env.NODE_ENV === "development";

// «?ruling=4-7» shows the ruling with these made-up juror votes, on a local dev server only.
function sampleOf(req: Request) {
  const match = DEV ? new URL(req.url).searchParams.get("ruling")?.match(/^(\d{1,3})-(\d{1,3})$/) : null;
  return match ? { A: Number(match[1]), B: Number(match[2]) } : null;
}

// GET ?lang=uk&visitor=…: this browser's vote and the counts; who won only once the verdict is announced.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const visitor = params.get("visitor");
  const lang = params.get("lang") === "en" ? "en" : "uk";
  return NextResponse.json(await courtState(lang, isVisitorId(visitor) ? visitor : null, sampleOf(req)));
}

// POST { lang, side, visitor }: one vote per browser in each language's sitting. A vote after the announcement is
// kept too, so that the browser sees it next time, but the count leaves it out.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { lang?: unknown; side?: unknown; visitor?: unknown } | null;
  if (!body || !isCourtSide(body.side) || !isVisitorId(body.visitor) || (body.lang !== "uk" && body.lang !== "en")) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  // A local dev server shares the live database: trying the page out must not add votes to a real count.
  if (DEV) {
    const sample = sampleOf(req);
    return NextResponse.json({ ...(await courtState(body.lang, null, sample)), mine: body.side, late: Boolean(sample) });
  }
  const error = await recordVote(courtCaseFor(body.lang).id, body.side, body.visitor, ipHashOf(req));
  if (error) return NextResponse.json({ error }, { status: error === "too_many" ? 429 : 500 });
  return NextResponse.json(await courtState(body.lang, body.visitor));
}
