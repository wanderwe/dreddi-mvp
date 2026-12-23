import { getAdminClient } from "@/app/api/promises/[id]/common";
import { COURT_CASE, isCourtSide, shownCount, type CourtState } from "./cases";

// Server only. Viewers are the browsers that entered the hall (the page logs vote_seen once per browser).
export async function courtState(visitor: string | null): Promise<CourtState> {
  const admin = getAdminClient();
  const [viewers, voted, mine] = await Promise.all([
    admin.from("product_events").select("*", { count: "exact", head: true }).eq("name", "vote_seen").eq("ref", COURT_CASE.id),
    admin.from("case_votes").select("id", { count: "exact", head: true }).eq("case_id", COURT_CASE.id),
    visitor ? admin.from("case_votes").select("side").eq("case_id", COURT_CASE.id).eq("visitor", visitor).maybeSingle() : null,
  ]);
  const side = mine?.data?.side;
  return { mine: isCourtSide(side) ? side : null, viewers: shownCount(viewers.count), voted: shownCount(voted.count) };
}
