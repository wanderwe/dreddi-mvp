import { getAdminClient } from "@/app/api/promises/[id]/common";
import { JudgeError } from "@/lib/ai/askJudge";
import { checkoutEnabledFor, paidSubscription } from "./paddleServer";
import { countFrom, disputesLeft, parsePlan, planLimitsEnabled, PLANS, type Allowance, type Plan } from "./plans";

// Server only: who may start or join a dispute. A guest takes part in one dispute without an account;
// after that they sign in. A signed-in person creates up to their plan's disputes a month; joining is free.

type Who = { userId: string | null; secretHash: string };

export async function planOf(userId: string): Promise<Plan> {
  const { data } = await getAdminClient().from("profiles").select("plan").eq("id", userId).maybeSingle();
  return parsePlan(data?.plan);
}

// Disputes this person created since a moment (the month's start, see countFrom): as side A of a dispute
// for two, or as the creator of a chat dispute. Counted by account, so disputes made as a guest and
// adopted on sign-in count too.
export async function disputesSince(userId: string, from: Date) {
  const admin = getAdminClient();
  const since = from.toISOString();
  const [{ count: quick }, { count: chat }] = await Promise.all([
    admin.from("quick_dispute_parties").select("id", { count: "exact", head: true }).eq("role", "A").eq("user_id", userId).gte("joined_at", since),
    admin.from("quick_chat_disputes").select("id", { count: "exact", head: true }).eq("creator_user_id", userId).gte("created_at", since),
  ]);
  return (quick ?? 0) + (chat ?? 0);
}

// Whether this browser already took part in a dispute without an account.
async function guestTookPart(secretHash: string) {
  const admin = getAdminClient();
  const [{ count: sides }, { count: chats }] = await Promise.all([
    admin.from("quick_dispute_parties").select("id", { count: "exact", head: true }).eq("secret_hash", secretHash).is("user_id", null),
    admin.from("quick_chat_disputes").select("id", { count: "exact", head: true }).eq("creator_secret_hash", secretHash).is("creator_user_id", null),
  ]);
  return (sides ?? 0) + (chats ?? 0) > 0;
}

export async function getAllowance(who: Who): Promise<Allowance> {
  if (!planLimitsEnabled()) return { limited: false };
  if (!who.userId) return (await guestTookPart(who.secretHash)) ? { limited: true, signInRequired: true } : { limited: false };
  const [plan, requested, paid] = await Promise.all([
    planOf(who.userId),
    hasRequested(who.userId),
    paidSubscription(who.userId),
  ]);
  const used = await disputesSince(who.userId, countFrom(new Date(), paid?.startedAt ?? null));
  const billing = paid?.billing ?? null;
  return {
    limited: true,
    signInRequired: false,
    plan,
    used,
    left: disputesLeft(plan, used),
    limit: PLANS[plan].disputesPerMonth,
    requested,
    checkout: checkoutEnabledFor(who.userId),
    subscribed: billing !== null,
    billing,
  };
}

// The plan this person asked for on /pricing, if any (null for none or an older request without a plan).
async function hasRequested(userId: string): Promise<Plan | null> {
  const { data } = await getAdminClient().from("plan_requests").select("plan").eq("user_id", userId).maybeSingle();
  return data?.plan === "plus" || data?.plan === "pro" ? data.plan : null;
}

// «Перейти на Plus / Pro» on /pricing: there is no payment yet, so the plan is asked for and set by hand.
// One request per account; a later click replaces the plan.
export async function requestBiggerPlan(userId: string | null, plan: unknown) {
  if (!userId) throw new JudgeError("sign_in_required", 403);
  if (plan !== "plus" && plan !== "pro") throw new JudgeError("Unknown plan", 400);
  const { error } = await getAdminClient()
    .from("plan_requests")
    .upsert({ user_id: userId, plan, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new JudgeError(`Could not save the request: ${error.message}`, 500);
  return { requested: plan };
}

// Before a new dispute (create) or a second side (join). Does nothing while limits are off.
export async function checkDisputeAllowance(who: Who, action: "create" | "join") {
  const allowance = await getAllowance(who);
  if (!allowance.limited) return;
  if (allowance.signInRequired) throw new JudgeError("sign_in_required", 403);
  if (action === "create" && allowance.left === 0) throw new JudgeError("plan_limit", 429);
}
