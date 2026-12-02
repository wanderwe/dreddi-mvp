// Paddle, server only: keys, the webhook signature, subscriptions and the customer portal.

import { getAdminClient } from "@/app/api/promises/[id]/common";
import { JudgeError } from "@/lib/ai/askJudge";
import { firstPaidStart, PAID_STATUSES, paddleEnvironment, paddlePriceIds, planForSubscription } from "./paddle";
import type { Billing, PaidPeriod, Plan } from "./plans";

export { verifyPaddleSignature } from "./paddleSignature";

const apiBase = () => (paddleEnvironment() === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com");

const configured = () =>
  Boolean(process.env.PADDLE_API_KEY && process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN && Object.keys(paddlePriceIds()).length === 2);

// Who pays through Paddle: everyone once PADDLE_CHECKOUT_ALL=true (live), until then the testers' account ids.
export const checkoutEnabledFor = (userId: string) => {
  if (!configured()) return false;
  if (process.env.PADDLE_CHECKOUT_ALL === "true") return true;
  return (process.env.PADDLE_TESTER_IDS ?? "").split(",").map((id) => id.trim()).includes(userId);
};

type SubscriptionEvent = {
  id: string;
  status: string;
  customer_id: string;
  started_at?: string | null;
  items?: { price?: { id?: string } }[];
  custom_data?: { user_id?: unknown } | null;
  current_billing_period?: { starts_at?: string; ends_at?: string } | null;
  scheduled_change?: { action?: string; effective_at?: string } | null;
};

// A subscription.* notification: keep the subscription and give its owner the plan it pays for.
// Notifications can arrive out of order, so an older one than what is stored changes nothing.
export async function applySubscriptionEvent(sub: SubscriptionEvent, occurredAt: string) {
  const admin = getAdminClient();
  const priceId = sub.items?.[0]?.price?.id ?? null;

  const { data: existing } = await admin
    .from("paddle_subscriptions")
    .select("user_id,event_occurred_at")
    .eq("subscription_id", sub.id)
    .maybeSingle();
  const userId = typeof sub.custom_data?.user_id === "string" ? sub.custom_data.user_id : existing?.user_id;
  if (!userId) return { skipped: "no user" };
  if (existing && new Date(existing.event_occurred_at) > new Date(occurredAt)) return { skipped: "older event" };

  // One row per person: news of an old, ended subscription must not replace a newer paid one.
  const { data: current } = await admin
    .from("paddle_subscriptions")
    .select("subscription_id,status,started_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (current && current.subscription_id !== sub.id && PAID_STATUSES.includes(current.status) && !PAID_STATUSES.includes(sub.status)) {
    return { skipped: "an older subscription" };
  }

  const { error } = await admin.from("paddle_subscriptions").upsert(
    {
      user_id: userId,
      subscription_id: sub.id,
      customer_id: sub.customer_id,
      price_id: priceId,
      status: sub.status,
      started_at: firstPaidStart(current?.started_at, sub.started_at),
      current_period_start: sub.current_billing_period?.starts_at ?? null,
      current_period_end: sub.current_billing_period?.ends_at ?? null,
      scheduled_cancel_at: sub.scheduled_change?.action === "cancel" ? (sub.scheduled_change.effective_at ?? null) : null,
      event_occurred_at: occurredAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (error) throw new Error(`Could not save the subscription: ${error.message}`);

  // The admin's own plan is never touched by a test purchase.
  const plan = planForSubscription(sub.status, priceId);
  await admin.from("profiles").update({ plan }).eq("id", userId).neq("plan", "admin");
  return { plan };
}

async function subscriptionOf(userId: string) {
  const { data } = await getAdminClient()
    .from("paddle_subscriptions")
    .select("subscription_id,customer_id,price_id,status,current_period_start,current_period_end,scheduled_cancel_at")
    .eq("user_id", userId)
    .maybeSingle();
  return data && PAID_STATUSES.includes(data.status) ? data : null;
}

// For «Тариф» in profile settings: when the next payment is due, or when a cancelled plan ends,
// and whether Paddle could not charge the card; and the paid period, which the limit is counted over.
// null for someone without a paid subscription.
export async function paidSubscription(userId: string): Promise<{ billing: Billing; period: PaidPeriod } | null> {
  const sub = await subscriptionOf(userId);
  if (!sub) return null;
  return {
    billing: {
      nextAt: sub.scheduled_cancel_at ? null : sub.current_period_end,
      endsAt: sub.scheduled_cancel_at,
      pastDue: sub.status === "past_due",
    },
    period: { start: sub.current_period_start, end: sub.current_period_end },
  };
}

async function paddleFetch(path: string, init: RequestInit) {
  const res = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.PADDLE_API_KEY}`, "Content-Type": "application/json" },
  });
  const body = (await res.json().catch(() => null)) as { data?: unknown; error?: { detail?: string } } | null;
  if (!res.ok) throw new JudgeError(`Paddle: ${body?.error?.detail ?? res.status}`, 502);
  return body?.data;
}

// «Керувати підпискою»: a one-off link to Paddle's customer portal (cancel, card, invoices).
export async function portalUrl(userId: string | null) {
  if (!userId) throw new JudgeError("sign_in_required", 403);
  const sub = await subscriptionOf(userId);
  if (!sub) throw new JudgeError("No subscription", 404);
  const data = (await paddleFetch(`/customers/${sub.customer_id}/portal-sessions`, {
    method: "POST",
    body: JSON.stringify({ subscription_ids: [sub.subscription_id] }),
  })) as { urls?: { general?: { overview?: string } } };
  const url = data?.urls?.general?.overview;
  if (!url) throw new JudgeError("Paddle gave no portal link", 502);
  return { url };
}

// Plus to Pro or back for someone already paying: the same subscription changes price, charged or credited
// for the rest of the month, so nobody ends up with two subscriptions. The notification then sets the plan.
// With preview, nothing changes: Paddle says what would be charged now (0 when moving down, which is credited).
export async function changePlan(userId: string | null, plan: unknown, preview = false) {
  if (!userId) throw new JudgeError("sign_in_required", 403);
  if (!checkoutEnabledFor(userId)) throw new JudgeError("Payments are not open yet", 403);
  const priceId = plan === "plus" || plan === "pro" ? paddlePriceIds()[plan as Plan] : undefined;
  if (!priceId) throw new JudgeError("Unknown plan", 400);
  const sub = await subscriptionOf(userId);
  if (!sub) throw new JudgeError("No subscription", 404);
  if (sub.price_id === priceId) return { changed: false };
  const body = JSON.stringify({ items: [{ price_id: priceId, quantity: 1 }], proration_billing_mode: "prorated_immediately" });
  if (preview) {
    const data = (await paddleFetch(`/subscriptions/${sub.subscription_id}/preview`, { method: "PATCH", body })) as {
      update_summary?: { result?: { action?: string; amount?: string; currency_code?: string } };
    };
    const result = data?.update_summary?.result;
    const charge = result?.action === "charge" ? Number(result.amount ?? 0) / 100 : 0;
    return { charge, currency: result?.currency_code ?? "USD" };
  }
  await paddleFetch(`/subscriptions/${sub.subscription_id}`, { method: "PATCH", body });
  return { changed: true };
}
