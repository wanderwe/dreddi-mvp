"use client";

import { useState } from "react";
import { Check } from "lucide-react";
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

// The three plans as cards. Until Paddle is live, «Перейти на Plus / Pro» saves a request
// (plan_requests, one per account, the latest plan wins) instead of taking a payment.

const SHOWN: Plan[] = ["free", "plus", "pro"];
const usd = (value: number) => `$${value.toFixed(2)}`;
const planName = (plan: Plan) => plan.charAt(0).toUpperCase() + plan.slice(1);

export function PricingPlans() {
  const t = useT();
  const locale = useLocale();
  const signedIn = useSignedIn();
  const allowance = useAllowance(signedIn);
  const loginHref = useLoginHref();
  const [requested, setRequested] = useState<Plan | null>(null);
  const [sending, setSending] = useState<Plan | null>(null);

  const account =
    allowance?.limited && !allowance.signInRequired ? allowance : null;
  const requestedPlan = requested ?? account?.requested ?? null;
  const plural = new Intl.PluralRules(locale === "en" ? "en" : "uk");
  // One card stands out: the person's own plan, or Pro for a guest (and the admin, who has none of these).
  const highlightedPlan: Plan =
    account && SHOWN.includes(account.plan) ? account.plan : "pro";

  const upgrade = async (plan: Plan) => {
    setSending(plan);
    const res = await decideFetch("/api/decide/plan-request", {
      method: "POST",
      body: JSON.stringify({ plan }),
    }).catch(() => null);
    setSending(null);
    if (res?.ok) setRequested(plan);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-3">
        {SHOWN.map((plan) => {
          const count = PLANS[plan].disputesPerMonth ?? 0;
          const price = PLAN_PRICES_USD[plan];
          const current = account?.plan === plan;
          const best = plan === "pro";
          const badge = current
            ? t("pricing.current")
            : best
              ? t("pricing.bestValue")
              : null;
          const highlighted = plan === highlightedPlan;
          const buttonClass = `${best ? primaryButtonClass : secondaryButtonClass} w-full text-center`;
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
              <h2 className="text-lg font-semibold text-tone-white">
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
                  {requestedPlan === plan ? (
                    // Once asked for, the plan's button gives way to the note, so the card keeps its height.
                    <p className="text-sm text-tone-300">
                      {t("pricing.requested", { plan: planName(plan) })}
                    </p>
                  ) : signedIn === false ? (
                    <a href={loginHref} className={buttonClass}>
                      {t("pricing.upgrade", { plan: planName(plan) })}
                    </a>
                  ) : (
                    <button
                      type="button"
                      className={buttonClass}
                      disabled={sending !== null || signedIn === null}
                      onClick={() => void upgrade(plan)}
                    >
                      {t("pricing.upgrade", { plan: planName(plan) })}
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>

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
          {t("pricing.notes.paddle")}
        </p>
      </div>
    </div>
  );
}
