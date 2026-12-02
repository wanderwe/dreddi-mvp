import { isSelfPromise, type SelfPromiseFields } from "../selfPromise";

// Plans: what each plan allows, and whether limits apply at all. No database access here.
// Promises are never limited: every promise brings a second person to Dreddi. Disputes are, because
// each one costs a model verdict. See docs/plans-and-limits.md.

export type Plan = "free" | "plus" | "pro" | "admin";

// null: no monthly limit (admin only). The daily anti-abuse limits apply to every plan.
export const PLANS: Record<Plan, { disputesPerMonth: number | null }> = {
  free: { disputesPerMonth: 3 },
  plus: { disputesPerMonth: 10 },
  pro: { disputesPerMonth: 30 },
  admin: { disputesPerMonth: null },
};

// Monthly price in US dollars, shown on the pricing page; paid through Paddle once it is live.
export const PLAN_PRICES_USD: Partial<Record<Plan, number>> = { plus: 4.99, pro: 9.99 };

// A paid subscription as profile settings show it: the next payment, or the end of a cancelled one.
export type Billing = { nextAt: string | null; endsAt: string | null; pastDue: boolean };

// What a person may do next, as /api/decide/allowance returns it.
export type Allowance =
  | { limited: false }
  | { limited: true; signInRequired: true }
  | { limited: true; signInRequired: false; plan: Plan; used: number; arbitration: number; left: number | null; limit: number | null; requested: Plan | null; checkout: boolean; subscribed: boolean; billing: Billing | null };

export const parsePlan = (value: unknown): Plan =>
  typeof value === "string" && Object.hasOwn(PLANS, value) ? (value as Plan) : "free";

// On unless PLAN_LIMITS_ENABLED=false in Vercel, which turns every limit off without a new deploy.
export const planLimitsEnabled = () => process.env.PLAN_LIMITS_ENABLED !== "false";

// Months are counted in UTC: a few hours off Kyiv time at the turn of a month does not matter for a limit.
export const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

// From when this month's disputes count: the 1st of the month, or the moment the person first started
// paying if that was later, so a first Plus bought mid-month gives the full 10 and not 10 minus what Free
// used. Only the first purchase: a later subscription counts from the 1st (see firstPaidStart).
export const countFrom = (now: Date, subscribedAt: string | null) => {
  const start = monthStart(now);
  const since = subscribedAt ? new Date(subscribedAt) : null;
  return since && since > start && since <= now ? since : start;
};

export const disputesLeft = (plan: Plan, used: number) => {
  const limit = PLANS[plan].disputesPerMonth;
  return limit === null ? null : Math.max(0, limit - used);
};

// Arbitration cases a person opened since a moment, from the sides' messages (oldest first, no Dreddi
// answers or approvals) on the promises they wrote on: whoever wrote first on a deal opened its case.
// A promise to oneself is Dreddi's check and is free.
export const casesOpenedBy = (
  userId: string,
  from: Date,
  messages: { promise_id: string; author_id: string | null; created_at: string }[],
  promises: (SelfPromiseFields & { id: string })[]
) => {
  const opener = new Map<string, { author_id: string | null; created_at: string }>();
  for (const row of messages) if (!opener.has(row.promise_id)) opener.set(row.promise_id, row);
  return promises.filter((promise) => {
    const first = opener.get(promise.id);
    return !isSelfPromise(promise) && first?.author_id === userId && new Date(first.created_at) >= from;
  }).length;
};
