// Creem: what needs no database or network, so tests can import it. See docs/plans-and-limits.md.
// Until Creem approves the store, checkout is open only where CREEM_CHECKOUT_ALL=true (the preview) or to
// the accounts in CREEM_TESTER_IDS; everyone else keeps the «request a plan» flow.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { Plan } from "./plans";

// Test keys start with creem_test_ and work only against the test API; the two environments share nothing.
export const creemApiBase = (apiKey = process.env.CREEM_API_KEY ?? "") =>
  apiKey.startsWith("creem_test_") ? "https://test-api.creem.io/v1" : "https://api.creem.io/v1";

export const creemProductIds = (): Partial<Record<Plan, string>> => {
  const ids: Partial<Record<Plan, string>> = {};
  if (process.env.CREEM_PRODUCT_PLUS) ids.plus = process.env.CREEM_PRODUCT_PLUS;
  if (process.env.CREEM_PRODUCT_PRO) ids.pro = process.env.CREEM_PRODUCT_PRO;
  return ids;
};

export const planForProduct = (productId: string | null | undefined): Plan | null => {
  if (!productId) return null;
  const match = Object.entries(creemProductIds()).find(([, id]) => id === productId);
  return match ? (match[0] as Plan) : null;
};

// A subscription gives its plan while it is paid for: active, trialing, past_due while Creem retries the
// card, and scheduled_cancel, which stays active until the end of the paid period. canceled, unpaid and
// paused give Free.
export const PAID_STATUSES = ["active", "trialing", "past_due", "scheduled_cancel"];

export const planForSubscription = (status: string, productId: string | null | undefined): Plan =>
  PAID_STATUSES.includes(status) ? (planForProduct(productId) ?? "free") : "free";

// When the person first started paying, kept from the first subscription: a record only, since the limit is
// counted per paid period (see countFrom).
export const firstPaidStart = (stored: string | null | undefined, incoming: string | null | undefined) =>
  stored ?? incoming ?? null;

// creem-signature: the hex HMAC-SHA256 of the raw request body, keyed with the webhook secret.
export function verifyCreemSignature(rawBody: string, header: string | null, secret: string) {
  if (!header || !secret || !/^[0-9a-f]+$/i.test(header)) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"), "hex");
  const given = Buffer.from(header, "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// Creem's objects come either expanded or as a bare id, depending on the event.
export const idOf = (value: unknown): string | null => {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && typeof (value as { id?: unknown }).id === "string") {
    return (value as { id: string }).id;
  }
  return null;
};

export type CreemSubscription = {
  id: string;
  status: string;
  customer?: unknown;
  product?: unknown;
  items?: { product_id?: string }[];
  current_period_start_date?: string | null;
  current_period_end_date?: string | null;
  created_at?: string | null;
  metadata?: Record<string, unknown> | null;
};

export const productOf = (sub: CreemSubscription) => idOf(sub.product) ?? sub.items?.[0]?.product_id ?? null;

// What a subscription event stores, before the database: the plan it gives and the dates «Тариф» shows.
export const subscriptionRow = (sub: CreemSubscription) => ({
  subscription_id: sub.id,
  customer_id: idOf(sub.customer),
  product_id: productOf(sub),
  status: sub.status,
  current_period_start: sub.current_period_start_date ?? null,
  current_period_end: sub.current_period_end_date ?? null,
  scheduled_cancel_at: sub.status === "scheduled_cancel" ? (sub.current_period_end_date ?? null) : null,
});
