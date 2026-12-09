import { createHash } from "node:crypto";
import { getAdminClient } from "@/app/api/promises/[id]/common";
import { MIN_VOTES_SHOWN, findCase, type VoteSide } from "./cases";

// Server only: votes on the published disputes. One vote per browser per dispute; one address casts at
// most VOTES_PER_IP_PER_DAY, so a script cannot push a dispute either way.

const VOTES_PER_IP_PER_DAY = 200;
const VISITOR = /^[A-Za-z0-9_-]{1,64}$/;

export type CaseTally = { id: string; mine: VoteSide | null; total: number; split: Record<VoteSide, number> | null };

export const ipHashOf = (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip");
  return ip ? createHash("sha256").update(`ip:${ip}`).digest("hex") : null;
};

// For each dispute: this browser's vote and the count; the split in percent only once there are enough votes.
export async function tallies(ids: string[], visitor: string | null): Promise<CaseTally[]> {
  const admin = getAdminClient();
  const { data } = await admin.from("case_votes").select("case_id,side,visitor").in("case_id", ids);
  const rows = (data ?? []) as { case_id: string; side: VoteSide; visitor: string }[];
  return ids.map((id) => {
    const votes = rows.filter((row) => row.case_id === id);
    const counts = { A: 0, B: 0, both: 0 } as Record<VoteSide, number>;
    for (const vote of votes) counts[vote.side] += 1;
    const total = votes.length;
    const mine = visitor ? (votes.find((vote) => vote.visitor === visitor)?.side ?? null) : null;
    const percent = (n: number) => Math.round((n / total) * 100);
    const split = total >= MIN_VOTES_SHOWN ? { A: percent(counts.A), B: percent(counts.B), both: percent(counts.both) } : null;
    return { id, mine, total, split };
  });
}

export async function castVote(caseId: string, side: VoteSide, visitor: unknown, ipHash: string | null) {
  if (!findCase(caseId)) return { error: "not_found" as const };
  if (typeof visitor !== "string" || !VISITOR.test(visitor)) return { error: "bad_request" as const };
  const admin = getAdminClient();
  if (ipHash) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("case_votes")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", since);
    if ((count ?? 0) >= VOTES_PER_IP_PER_DAY) return { error: "too_many" as const };
  }
  // A second vote from the same browser keeps the first: the result is what was seen, not a do-over.
  await admin.from("case_votes").upsert(
    { case_id: caseId, side, visitor, ip_hash: ipHash },
    { onConflict: "case_id,visitor", ignoreDuplicates: true }
  );
  const [tally] = await tallies([caseId], visitor);
  return { tally };
}
