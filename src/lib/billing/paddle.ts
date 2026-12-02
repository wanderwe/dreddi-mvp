// Paddle: what is shared by the server and the browser (no secrets here). See docs/plans-and-limits.md.
// Until Paddle approves the live account, the sandbox runs on production for testers only
// (PADDLE_TESTER_IDS); everyone else keeps the «request a plan» flow.

import type { Plan } from "./plans";

export type PaddleEnvironment = "sandbox" | "production";

export const paddleEnvironment = (): PaddleEnvironment =>
  process.env.NEXT_PUBLIC_PADDLE_ENV === "production" ? "production" : "sandbox";

// Price ids are not secret: the browser needs them to open a checkout.
export const paddlePriceIds = (): Partial<Record<Plan, string>> => {
  const ids: Partial<Record<Plan, string>> = {};
  if (process.env.NEXT_PUBLIC_PADDLE_PRICE_PLUS) ids.plus = process.env.NEXT_PUBLIC_PADDLE_PRICE_PLUS;
  if (process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO) ids.pro = process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO;
  return ids;
};

export const planForPrice = (priceId: string | null | undefined): Plan | null => {
  if (!priceId) return null;
  const match = Object.entries(paddlePriceIds()).find(([, id]) => id === priceId);
  return match ? (match[0] as Plan) : null;
};

// A subscription gives its plan while it is paid for: active, or past_due while Paddle retries the card.
// Canceled and paused give Free. A cancellation scheduled for the end of the month stays active until then.
// When the person first started paying: kept from the first subscription, so a later one (cancel, use the
// free 3, subscribe again) does not start the month's count anew. Only the first purchase gives 3 + 10.
export const firstPaidStart = (stored: string | null | undefined, incoming: string | null | undefined) =>
  stored ?? incoming ?? null;

export const PAID_STATUSES = ["active", "trialing", "past_due"];

export const planForSubscription = (status: string, priceId: string | null | undefined): Plan =>
  PAID_STATUSES.includes(status) ? (planForPrice(priceId) ?? "free") : "free";
