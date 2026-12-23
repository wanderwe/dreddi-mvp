import { getAdminClient } from "@/app/api/promises/[id]/common";
import type { Locale } from "@/lib/i18n/locales";
import { COURT_CASES, VERDICT_AT, VOTES_FROM, isAnnounced, isCourtSide, rule, shownCount, type CourtSide, type CourtState } from "./cases";
import { COURT_VERDICTS } from "./verdicts";

// Server only. Viewers are the browsers that entered the hall (the page logs vote_seen once per browser).
// sample: made-up juror votes, only for looking at the ruling on a local dev server before it is announced.
export async function courtState(lang: Locale, visitor: string | null, sample: Record<CourtSide, number> | null = null): Promise<CourtState> {
  const { id } = COURT_CASES[lang];
  const admin = getAdminClient();
  const votes = (side?: CourtSide) => {
    const query = admin.from("case_votes").select("id", { count: "exact", head: true }).eq("case_id", id).gte("created_at", VOTES_FROM).lt("created_at", VERDICT_AT);
    return side ? query.eq("side", side) : query;
  };
  const announced = isAnnounced();
  const [viewers, voted, own, a, b] = await Promise.all([
    admin.from("product_events").select("*", { count: "exact", head: true }).eq("name", "vote_seen").eq("ref", id),
    votes(),
    visitor ? admin.from("case_votes").select("side,created_at").eq("case_id", id).eq("visitor", visitor).maybeSingle() : null,
    announced ? votes("A") : null,
    announced ? votes("B") : null,
  ]);
  // A failed count must not turn into a wrong ruling: the page then stays as before the announcement.
  const jurors = sample ?? (a && b && a.count !== null && b.count !== null ? { A: a.count, B: b.count } : null);
  const { side: dreddi, why, nuance } = COURT_VERDICTS[lang];
  const side = own?.data?.side;
  return {
    mine: isCourtSide(side) ? side : null,
    late: Boolean(own?.data) && Date.parse(own?.data?.created_at) >= Date.parse(VERDICT_AT),
    viewers: shownCount(viewers.count),
    voted: shownCount(voted.count),
    ruling: jurors && { ...rule(jurors, dreddi), why, nuance },
  };
}
