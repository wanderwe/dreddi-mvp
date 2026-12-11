"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Crown, Sprout, Star } from "lucide-react";
import {
  decideFetch,
  primaryButtonClass,
  secondaryButtonClass,
  useAllowance,
  useLoginHref,
  useSignedIn,
} from "@/app/decide/shared";
import { PLAN_PRICES_USD, PLANS, type Plan } from "@/lib/billing/plans";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";

// The three plans as cards. «Перейти на Plus / Pro» sends to Creem's checkout page those it is open to
// (allowance.checkout: testers until the live account is approved, then everyone); someone already paying
// switches price on the same subscription, after confirming what is charged now (or credited, moving down).
// For everyone else it saves a request (plan_requests).

const SHOWN: Plan[] = ["free", "plus", "pro"];
const usd = (value: number) => `$${value.toFixed(2)}`;
const money = (value: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
const RANK: Record<Plan, number> = { free: 0, plus: 1, pro: 2, admin: 3 };
const planName = (plan: Plan) => plan.charAt(0).toUpperCase() + plan.slice(1);

export function PricingPlans() {
  const t = useT();
  const locale = useLocale();
  const signedIn = useSignedIn();
  const [reload, setReload] = useState(0);
  const [tries, setTries] = useState(0);
  const allowance = useAllowance(signedIn, reload);
  // A guest's «Перейти на Plus» signs in first and comes back with ?buy=plus, which then goes on to pay.
  const loginHrefs: Record<string, string> = {
    plus: useLoginHref("?buy=plus"),
    pro: useLoginHref("?buy=pro"),
  };
  const [buy, setBuy] = useState<Plan | null>(null);
  const [requested, setRequested] = useState<Plan | null>(null);
  const [sending, setSending] = useState<Plan | null>(null);
  const [paid, setPaid] = useState<Plan | null>(null);
  // A subscriber's switch waits here for «Підтвердити»: about what Creem will charge now.
  const [pending, setPending] = useState<{
    plan: Plan;
    charge: number;
    currency: string;
  } | null>(null);

  const account =
    allowance?.limited && !allowance.signInRequired ? allowance : null;
  const requestedPlan = requested ?? account?.requested ?? null;
  const plural = new Intl.PluralRules(locale === "en" ? "en" : "uk");
  // A paid subscription decides the current plan (the profile may say admin).
  // One card stands out: the person's own plan, or Pro for a guest (and the admin, who has none of these).
  const accountPlan = account?.billing?.plan ?? account?.plan;
  const highlightedPlan: Plan =
    accountPlan && SHOWN.includes(accountPlan) ? accountPlan : "pro";
  // Moving down from a paid plan: «Перейти на», never «Upgrade to».
  const isLower = (plan: Plan) =>
    accountPlan ? RANK[plan] < RANK[accountPlan] : false;
  const labelFor = (plan: Plan) =>
    t(isLower(plan) ? "pricing.switchTo" : "pricing.upgrade", {
      plan: planName(plan),
    });

  // After a payment or a switch, ask again every 3 s until the webhook has set the new plan: then the
  // card shows «Ваш тариф» and the note goes. A minute at most; after that the note stays.
  useEffect(() => {
    if (!paid || accountPlan === paid || tries >= 20) return;
    const timer = window.setTimeout(() => {
      setTries((n) => n + 1);
      setReload((n) => n + 1);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [paid, accountPlan, tries]);

  // Back from Creem's checkout (/pricing?paid=plus): say the payment went through while the webhook
  // sets the plan. Read once from the address, then removed, so a reload does not say it again.
  useEffect(() => {
    const url = new URL(window.location.href);
    const back = url.searchParams.get("paid");
    if (back !== "plus" && back !== "pro") return;
    setPaid(back);
    url.searchParams.delete("paid");
    window.history.replaceState(null, "", url.toString());
  }, []);

  const request = async (plan: Plan) => {
    const res = await decideFetch("/api/decide/plan-request", {
      method: "POST",
      body: JSON.stringify({ plan }),
    }).catch(() => null);
    if (res?.ok) setRequested(plan);
  };

  const pay = async (plan: Plan) => {
    if (account?.subscribed) {
      const res = await decideFetch("/api/creem/change-plan", {
        method: "POST",
        body: JSON.stringify({ plan, preview: true }),
      }).catch(() => null);
      if (!res?.ok) return;
      const { charge, currency } = (await res.json()) as {
        charge?: number;
        currency?: string;
      };
      // No charge in the reply: the subscription is already on this plan, nothing to confirm.
      if (typeof charge !== "number" || !currency) return;
      setPending({ plan, charge, currency });
      return;
    }
    const res = await decideFetch("/api/creem/checkout", {
      method: "POST",
      body: JSON.stringify({ plan }),
    }).catch(() => null);
    const body = res?.ok ? ((await res.json()) as { url?: string }) : null;
    // Stays «sending» while the browser leaves for Creem, so the button is not pressed twice.
    if (body?.url) {
      window.location.assign(body.url);
      await new Promise(() => undefined);
    }
  };

  const switchPlan = async (plan: Plan) => {
    setSending(plan);
    const res = await decideFetch("/api/creem/change-plan", {
      method: "POST",
      body: JSON.stringify({ plan }),
    }).catch(() => null);
    if (res?.ok) {
      setTries(0);
      setPaid(plan);
      setPending(null);
    }
    setSending(null);
  };

  const upgrade = async (plan: Plan) => {
    setSending(plan);
    await (account?.checkout ? pay(plan) : request(plan)).catch(
      () => undefined,
    );
    setSending(null);
  };

  // Back from sign-in with ?buy=plus: read once and removed from the address, then, once the account
  // has loaded, the same as pressing «Перейти на Plus». Nothing happens if that is already the plan.
  useEffect(() => {
    const url = new URL(window.location.href);
    const wanted = url.searchParams.get("buy");
    if (wanted !== "plus" && wanted !== "pro") return;
    setBuy(wanted);
    url.searchParams.delete("buy");
    window.history.replaceState(null, "", url.toString());
  }, []);
  useEffect(() => {
    if (!buy || signedIn !== true || !allowance) return;
    setBuy(null);
    if (account && accountPlan !== buy) void upgrade(buy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buy, signedIn, allowance]);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-3">
        {SHOWN.map((plan) => {
          const count = PLANS[plan].disputesPerMonth ?? 0;
          const price = PLAN_PRICES_USD[plan];
          const current = accountPlan === plan;
          const best = plan === "pro";
          const badge = current
            ? t("pricing.current")
            : best
              ? t("pricing.bestValue")
              : null;
          const highlighted = plan === highlightedPlan;
          const buttonClass = `${best ? primaryButtonClass : secondaryButtonClass} w-full text-center`;
          const lower = isLower(plan);
          const actionLabel = labelFor(plan);
          return (
            <section
              key={plan}
              className={`relative flex flex-col rounded-3xl border p-6 backdrop-blur ${
                highlighted
                  ? "border-accent-300/60 bg-accent-500/10 shadow-xl shadow-accent-500/10"
                  : "border-tone-white/10 bg-tone-black/40"
              }`}
            >
              {badge && (
                <span className="absolute -top-3 left-6 rounded-full bg-emerald-400 px-3 py-0.5 text-xs font-semibold text-slate-950">
                  {badge}
                </span>
              )}
              {/* Plus and Pro get the same star and crown as the badge on a subscriber's profile; the sprout for Free is only shown here. */}
              <h2 className="flex items-center gap-2 text-lg font-semibold text-tone-white">
                {plan === "free" && <Sprout className="h-5 w-5 text-tone-400" aria-hidden />}
                {plan === "pro" && <Crown className="h-5 w-5 text-amber-300" aria-hidden />}
                {plan === "plus" && <Star className="h-5 w-5 text-violet-300" aria-hidden />}
                {planName(plan)}
              </h2>
              <p className="mt-3 text-3xl font-semibold text-tone-white">
                {price
                  ? t("pricing.perMonth", { price: usd(price) })
                  : t("pricing.free")}
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-tone-200">
                <li className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-accent-300"
                    aria-hidden
                  />
                  {t(`pricing.disputes.${plural.select(count)}`, { count })}
                </li>
                {price && (
                  <li className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-300"
                      aria-hidden
                    />
                    {t("pricing.perDispute", {
                      price: usd(Math.round((price / count) * 100) / 100),
                    })}
                  </li>
                )}
              </ul>
              {price && !current && (
                <div className="mt-6">
                  {paid === plan ? (
                    <p className="text-sm text-tone-300">
                      {t(lower ? "pricing.switched" : "pricing.paid")}
                    </p>
                  ) : requestedPlan === plan && !account?.checkout ? (
                    // Once asked for, the plan's button gives way to the note, so the card keeps its height.
                    <p className="text-sm text-tone-300">
                      {t("pricing.requested", { plan: planName(plan) })}
                    </p>
                  ) : signedIn === false ? (
                    <a href={loginHrefs[plan]} className={buttonClass}>
                      {actionLabel}
                    </a>
                  ) : (
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={sending !== null || pending !== null || signedIn === null}
                      onClick={() => void upgrade(plan)}
                    >
                      {actionLabel}
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {pending &&
        createPortal(
          // The switch is confirmed in a window over the page: the cards keep their height and no
          // other plan's button can be pressed meanwhile. Esc or a click outside closes it.
          <div
            className="fixed inset-0 z-[10020] flex items-center justify-center p-4"
            onKeyDown={(event) => {
              if (event.key === "Escape" && sending === null) setPending(null);
            }}
          >
            <button
              type="button"
              tabIndex={-1}
              aria-hidden
              className="absolute inset-0 cursor-default bg-tone-950/80 backdrop-blur-sm"
              onClick={() => sending === null && setPending(null)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="plan-switch-title"
              className="relative z-10 w-full max-w-sm space-y-4 rounded-2xl border border-tone-white/10 bg-[var(--surface-popover)] p-5 shadow-2xl shadow-tone-black/60"
            >
              <h3
                id="plan-switch-title"
                className="text-base font-semibold text-tone-white"
              >
                {`${labelFor(pending.plan)}?`}
              </h3>
              <p className="text-sm text-tone-200">
                {pending.charge > 0
                  ? t("pricing.confirmUp", {
                      amount: money(pending.charge, pending.currency),
                      price: usd(PLAN_PRICES_USD[pending.plan] ?? 0),
                    })
                  : t("pricing.confirmDown", {
                      plan: planName(pending.plan),
                      price: usd(PLAN_PRICES_USD[pending.plan] ?? 0),
                    })}
              </p>
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  autoFocus
                  className={`${primaryButtonClass} w-full text-center`}
                  disabled={sending !== null}
                  onClick={() => void switchPlan(pending.plan)}
                >
                  {pending.charge > 0
                    ? t("pricing.confirm")
                    : t("pricing.switchTo", { plan: planName(pending.plan) })}
                </button>
                <button
                  type="button"
                  className={`${secondaryButtonClass} w-full text-center`}
                  disabled={sending !== null}
                  onClick={() => setPending(null)}
                >
                  {t("pricing.cancel")}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      <div className="space-y-4 text-center">
        <p className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-tone-200">
          {(["cancel", "refund"] as const).map((key) => (
            <span key={key} className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-accent-300" aria-hidden />
              {t(`pricing.notes.${key}`)}
            </span>
          ))}
        </p>
        <p className="mx-auto max-w-xl text-xs text-tone-500">
          {t("pricing.notes.merchant")}
        </p>
      </div>
    </div>
  );
}
