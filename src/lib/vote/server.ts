import { createHash } from "node:crypto";
import { getAdminClient } from "@/app/api/promises/[id]/common";
import { MIN_VOTES_SHOWN, findCase, voteKey, type VoteSide } from "./cases";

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
// Votes are counted per voteKey, both languages together. Rows from before that carry the «-uk» id, so both
// ids are read, and a browser that voted in both languages counts once, with its first vote.
export async function tallies(ids: string[], visitor: string | null): Promise<CaseTally[]> {
  const admin = getAdminClient();
  const keys = ids.map(voteKey);
  const legacy = keys.map((key) => `${key}-uk`);
  const { data } = await admin
    .from("case_votes")
    .select("case_id,side,visitor,created_at")
    .in("case_id", [...new Set([...keys, ...legacy])])
    .order("created_at", { ascending: true });
  const rows = (data ?? []) as { case_id: string; side: VoteSide; visitor: string }[];
  return ids.map((id) => {
    const key = voteKey(id);
    const byVisitor = new Map<string, VoteSide>();
    for (const row of rows) {
      if (voteKey(row.case_id) === key && !byVisitor.has(row.visitor)) byVisitor.set(row.visitor, row.side);
    }
    const counts = { A: 0, B: 0, both: 0 } as Record<VoteSide, number>;
    for (const side of byVisitor.values()) counts[side] += 1;
    const total = byVisitor.size;
    const mine = visitor ? (byVisitor.get(visitor) ?? null) : null;
    const percent = (n: number) => Math.round((n / total) * 100);
    const split = total >= MIN_VOTES_SHOWN ? { A: percent(counts.A), B: percent(counts.B), both: percent(counts.both) } : null;
    return { id, mine, total, split };
  });
}

export const isVisitorId = (value: unknown): value is string => typeof value === "string" && VISITOR.test(value);

// Stores one vote per browser per dispute; returns what went wrong, or null. The caller checks the id and the side.
export async function recordVote(caseId: string, side: VoteSide, visitor: string, ipHash: string | null) {
  const admin = getAdminClient();
  if (ipHash) {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("case_votes")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", since);
    if ((count ?? 0) >= VOTES_PER_IP_PER_DAY) return "too_many" as const;
  }
  // A second vote from the same browser keeps the first: the result is what was seen, not a do-over. That
  // holds across languages too, including an old vote stored under the «-uk» id.
  const key = voteKey(caseId);
  const { count: already } = await admin
    .from("case_votes")
    .select("id", { count: "exact", head: true })
    .in("case_id", [key, `${key}-uk`])
    .eq("visitor", visitor);
  if (already) return null;
  const { error } = await admin.from("case_votes").upsert(
    { case_id: key, side, visitor, ip_hash: ipHash },
    { onConflict: "case_id,visitor", ignoreDuplicates: true }
  );
  return error ? ("not_saved" as const) : null;
}

export async function castVote(caseId: string, side: VoteSide, visitor: unknown, ipHash: string | null) {
  if (!findCase(caseId)) return { error: "not_found" as const };
  if (!isVisitorId(visitor)) return { error: "bad_request" as const };
  // A vote that was not saved still gets the counts here, as before: the deck keeps it on screen.
  if ((await recordVote(caseId, side, visitor, ipHash)) === "too_many") return { error: "too_many" as const };
  const [tally] = await tallies([caseId], visitor);
  return { tally };
}
