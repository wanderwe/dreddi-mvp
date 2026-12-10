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

// Monthly price in US dollars, shown on the pricing page; paid through Creem (Merchant of Record).
export const PLAN_PRICES_USD: Partial<Record<Plan, number>> = { plus: 4.99, pro: 9.99 };

// A paid subscription as profile settings show it: the next payment, or the end of a cancelled one.
// plan: the plan the Creem subscription pays for, which /pricing shows as current (the profile may say admin).
export type Billing = { nextAt: string | null; endsAt: string | null; pastDue: boolean; plan?: Plan | null };

// What a person may do next, as /api/decide/allowance returns it.
export type Allowance =
  | { limited: false }
  | { limited: true; signInRequired: true }
  | { limited: true; signInRequired: false; plan: Plan; used: number; arbitration: number; left: number | null; limit: number | null; requested: Plan | null; checkout: boolean; subscribed: boolean; billing: Billing | null; resetsAt: string };

export const parsePlan = (value: unknown): Plan =>
  typeof value === "string" && Object.hasOwn(PLANS, value) ? (value as Plan) : "free";

// On unless PLAN_LIMITS_ENABLED=false in Vercel, which turns every limit off without a new deploy.
export const planLimitsEnabled = () => process.env.PLAN_LIMITS_ENABLED !== "false";

// Months are counted in UTC: a few hours off Kyiv time at the turn of a month does not matter for a limit.
export const monthStart = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

// From when disputes count. Free: from the 1st of the month. A paid subscription: from the start of the paid
// period (the day of payment, monthly), so each payment gives exactly its plan's number (decided 2026-12-02).
// If the period has ended and Creem's news of the renewal is late, the new period starts where the old ended.
export type PaidPeriod = { start: string | null; end: string | null };
export const countFrom = (now: Date, period: PaidPeriod | null) => {
  // No period, or one starting in the future (clock skew): the calendar month, never hiding disputes made.
  if (!period?.start || new Date(period.start) > now) return monthStart(now);
  if (period.end && new Date(period.end) <= now) return new Date(period.end);
  return new Date(period.start);
};

// When the limit starts again, for «Він поновиться …»: the next payment while one is due; otherwise the 1st
// of the next month, after a cancelled plan ends if it is cancelled (it then counts as Free from the 1st).
export const limitResetsAt = (now: Date, billing: Billing | null) => {
  if (billing?.nextAt && new Date(billing.nextAt) > now) return new Date(billing.nextAt);
  const base = billing?.endsAt && new Date(billing.endsAt) > now ? new Date(billing.endsAt) : now;
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 1));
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
