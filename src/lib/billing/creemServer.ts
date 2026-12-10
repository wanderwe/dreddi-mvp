// Creem, server only: the API key, checkout, webhook events, subscriptions and the customer portal.
// Every call follows Creem's API reference (docs.creem.io/api-reference), checked 2026-12-10.

import { getAdminClient } from "@/app/api/promises/[id]/common";
import { JudgeError } from "@/lib/ai/askJudge";
import {
  creemApiBase,
  creemProductIds,
  firstPaidStart,
  idOf,
  PAID_STATUSES,
  planForProduct,
  planForSubscription,
  subscriptionRow,
  type CreemSubscription,
} from "./creem";
import { PLAN_PRICES_USD, type Billing, type PaidPeriod, type Plan } from "./plans";

const configured = () => Boolean(process.env.CREEM_API_KEY && Object.keys(creemProductIds()).length === 2);

// Who pays through Creem: everyone where CREEM_CHECKOUT_ALL=true, otherwise the testers' account ids.
export const checkoutEnabledFor = (userId: string) => {
  if (!configured()) return false;
  if (process.env.CREEM_CHECKOUT_ALL === "true") return true;
  return (process.env.CREEM_TESTER_IDS ?? "").split(",").map((id) => id.trim()).includes(userId);
};

async function creemFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(`${creemApiBase()}${path}`, {
    ...init,
    headers: { "x-api-key": process.env.CREEM_API_KEY ?? "", "Content-Type": "application/json" },
  });
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const message = body?.message ?? body?.error ?? res.status;
    throw new JudgeError(`Creem: ${Array.isArray(message) ? message.join("; ") : String(message)}`, 502);
  }
  return body ?? {};
}

// A subscription.* event, or the subscription inside checkout.completed (whose metadata names the person):
// keep the subscription and give its owner the plan it pays for. Events can arrive late or twice, so one
// older than what is stored changes nothing.
export async function applySubscription(
  sub: CreemSubscription,
  eventCreatedAt: string,
  metadata?: Record<string, unknown> | null,
  retried = false
): Promise<{ skipped: string } | { plan: string }> {
  const admin = getAdminClient();
  const row = subscriptionRow(sub);

  const { data: existing } = await admin
    .from("creem_subscriptions")
    .select("user_id,event_created_at")
    .eq("subscription_id", sub.id)
    .maybeSingle();
  const fromMetadata = metadata?.user_id ?? sub.metadata?.user_id;
  const userId = typeof fromMetadata === "string" ? fromMetadata : existing?.user_id;
  if (!userId) return { skipped: "no user" };
  if (existing && new Date(existing.event_created_at) > new Date(eventCreatedAt)) return { skipped: "older event" };

  // One row per person: news of an old, ended subscription must not replace a newer paid one.
  const { data: current } = await admin
    .from("creem_subscriptions")
    .select("subscription_id,status,started_at,customer_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (current && current.subscription_id !== sub.id && PAID_STATUSES.includes(current.status) && !PAID_STATUSES.includes(sub.status)) {
    return { skipped: "an older subscription" };
  }
  const customerId = row.customer_id ?? (current?.subscription_id === sub.id ? current.customer_id : null);
  if (!customerId) return { skipped: "no customer" };

  const { error } = await admin.from("creem_subscriptions").upsert(
    {
      user_id: userId,
      ...row,
      customer_id: customerId,
      started_at: firstPaidStart(current?.started_at, sub.created_at),
      event_created_at: eventCreatedAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  // checkout.completed and subscription.active arrive together: when both insert the first row at once,
  // the loser hits the subscription_id key. Run it again, now as an update of the row the other one wrote.
  if (error?.code === "23505" && !retried) return applySubscription(sub, eventCreatedAt, metadata, true);
  if (error) throw new Error(`Could not save the subscription: ${error.message}`);

  // The admin's own plan is never touched by a test purchase.
  const plan = planForSubscription(sub.status, row.product_id);
  await admin.from("profiles").update({ plan }).eq("id", userId).neq("plan", "admin");
  return { plan };
}

// refund.created: the terms say a refunded account moves back to Free, so a subscription still running
// is cancelled at once; Creem's subscription.canceled event then sets the plan.
export async function cancelRefunded(subscription: unknown) {
  const subscriptionId = idOf(subscription);
  if (!subscriptionId) return { skipped: "no subscription" };
  const { data } = await getAdminClient()
    .from("creem_subscriptions")
    .select("status")
    .eq("subscription_id", subscriptionId)
    .maybeSingle();
  if (!data || !PAID_STATUSES.includes(data.status)) return { skipped: "not running" };
  await creemFetch(`/subscriptions/${subscriptionId}/cancel`, { method: "POST", body: JSON.stringify({ mode: "immediate" }) });
  return { cancelled: subscriptionId };
}

async function subscriptionOf(userId: string) {
  const { data } = await getAdminClient()
    .from("creem_subscriptions")
    .select("subscription_id,customer_id,product_id,status,current_period_start,current_period_end,scheduled_cancel_at")
    .eq("user_id", userId)
    .maybeSingle();
  return data && PAID_STATUSES.includes(data.status) ? data : null;
}

// For «Тариф» in profile settings: when the next payment is due, or when a cancelled plan ends,
// and whether Creem could not charge the card; and the paid period, which the limit is counted over.
// null for someone without a paid subscription.
export async function paidSubscription(userId: string): Promise<{ billing: Billing; period: PaidPeriod } | null> {
  const sub = await subscriptionOf(userId);
  if (!sub) return null;
  return {
    billing: {
      nextAt: sub.scheduled_cancel_at ? null : sub.current_period_end,
      endsAt: sub.scheduled_cancel_at,
      pastDue: sub.status === "past_due",
      plan: planForProduct(sub.product_id),
    },
    period: { start: sub.current_period_start, end: sub.current_period_end },
  };
}

// «Перейти на Plus / Pro» for someone not yet paying: a Creem checkout page to send them to. Creem copies
// metadata onto the checkout and its subscription: that is how the webhook knows whose plan to change.
export async function createCheckout(userId: string | null, plan: unknown, origin: string) {
  if (!userId) throw new JudgeError("sign_in_required", 403);
  if (!checkoutEnabledFor(userId)) throw new JudgeError("Payments are not open yet", 403);
  const productId = plan === "plus" || plan === "pro" ? creemProductIds()[plan as Plan] : undefined;
  if (!productId) throw new JudgeError("Unknown plan", 400);
  if (await subscriptionOf(userId)) throw new JudgeError("Already subscribed", 409);

  const { data } = await getAdminClient().auth.admin.getUserById(userId);
  const email = data.user?.email;
  const checkout = await creemFetch("/checkouts", {
    method: "POST",
    body: JSON.stringify({
      product_id: productId,
      request_id: `${userId}:${Date.now()}`,
      success_url: `${origin}/pricing?paid=${plan}`,
      metadata: { user_id: userId },
      ...(email ? { customer: { email } } : {}),
    }),
  });
  const url = checkout.checkout_url;
  if (typeof url !== "string") throw new JudgeError("Creem gave no checkout link", 502);
  return { url };
}

// «Керувати підпискою»: a link to Creem's customer portal (cancel, resume, card, invoices).
export async function portalUrl(userId: string | null) {
  if (!userId) throw new JudgeError("sign_in_required", 403);
  const sub = await subscriptionOf(userId);
  if (!sub) throw new JudgeError("No subscription", 404);
  const data = await creemFetch("/customers/billing", {
    method: "POST",
    body: JSON.stringify({ customer_id: sub.customer_id }),
  });
  const url = data.customer_portal_link;
  if (typeof url !== "string") throw new JudgeError("Creem gave no portal link", 502);
  return { url };
}

// Plus to Pro or back for someone already paying: the same subscription moves to the other product, with
// the difference charged at once (Creem's proration-charge-immediately), so nobody ends up with two
// subscriptions. The webhook then sets the plan. Creem has no preview of the charge, so with preview the
// amount is our own estimate: the price difference for the unused part of the paid period, before tax.
export async function changePlan(userId: string | null, plan: unknown, preview = false) {
  if (!userId) throw new JudgeError("sign_in_required", 403);
  if (!checkoutEnabledFor(userId)) throw new JudgeError("Payments are not open yet", 403);
  const productId = plan === "plus" || plan === "pro" ? creemProductIds()[plan as Plan] : undefined;
  if (!productId) throw new JudgeError("Unknown plan", 400);
  const sub = await subscriptionOf(userId);
  if (!sub) throw new JudgeError("No subscription", 404);
  if (sub.product_id === productId) return { changed: false };
  if (preview) {
    const from = Object.entries(creemProductIds()).find(([, id]) => id === sub.product_id)?.[0] as Plan | undefined;
    const difference = (PLAN_PRICES_USD[plan as Plan] ?? 0) - (from ? (PLAN_PRICES_USD[from] ?? 0) : 0);
    const start = sub.current_period_start ? new Date(sub.current_period_start).getTime() : NaN;
    const end = sub.current_period_end ? new Date(sub.current_period_end).getTime() : NaN;
    const left = end > start ? Math.min(1, Math.max(0, (end - Date.now()) / (end - start))) : 1;
    const charge = difference > 0 ? Math.round(difference * left * 100) / 100 : 0;
    return { charge, currency: "USD" };
  }
  // Up: the difference for the rest of the month is charged now. Down: no credit back, so Pro can't be
  // used for a month and then mostly refunded by moving down; the next renewal bills the lower price.
  const from = Object.entries(creemProductIds()).find(([, id]) => id === sub.product_id)?.[0] as Plan | undefined;
  const down = (PLAN_PRICES_USD[plan as Plan] ?? 0) < (from ? (PLAN_PRICES_USD[from] ?? 0) : 0);
  await creemFetch(`/subscriptions/${sub.subscription_id}/upgrade`, {
    method: "POST",
    body: JSON.stringify({
      product_id: productId,
      update_behavior: down ? "proration-none" : "proration-charge-immediately",
    }),
  });
  return { changed: true };
}
