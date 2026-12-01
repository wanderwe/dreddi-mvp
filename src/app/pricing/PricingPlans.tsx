"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { decideFetch, primaryButtonClass, secondaryButtonClass, useAllowance, useLoginHref, useSignedIn } from "@/app/decide/shared";
import { PLAN_PRICES_USD, PLANS, type Plan } from "@/lib/billing/plans";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";

// The three plans as cards. Until Paddle is live, Plus and Pro take a «notify me» request
// (plan_requests, one per account) instead of a payment.

const SHOWN: Plan[] = ["free", "plus", "pro"];
const usd = (value: number) => `$${value.toFixed(2)}`;

export function PricingPlans() {
  const t = useT();
  const locale = useLocale();
  const signedIn = useSignedIn();
  const allowance = useAllowance(signedIn);
  const loginHref = useLoginHref();
  const [requested, setRequested] = useState(false);
  const [sending, setSending] = useState(false);

  const account = allowance?.limited && !allowance.signInRequired ? allowance : null;
  const done = requested || Boolean(account?.requested);
  const plural = new Intl.PluralRules(locale === "en" ? "en" : "uk");

  const notify = async () => {
    setSending(true);
    const res = await decideFetch("/api/decide/plan-request", { method: "POST" }).catch(() => null);
    setSending(false);
    if (res?.ok) setRequested(true);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        {SHOWN.map((plan) => {
          const count = PLANS[plan].disputesPerMonth ?? 0;
          const price = PLAN_PRICES_USD[plan];
          const best = plan === "pro";
          const current = account?.plan === plan;
          return (
            <section
              key={plan}
              className={`relative flex flex-col rounded-3xl border p-6 backdrop-blur ${
                best ? "border-accent-300/50 bg-accent-500/10 shadow-xl shadow-accent-500/10" : "border-tone-white/10 bg-tone-black/40"
              }`}
            >
              {best && (
                <span className="absolute -top-3 left-6 rounded-full bg-emerald-400 px-3 py-0.5 text-xs font-semibold text-slate-950">
                  {t("pricing.bestValue")}
                </span>
              )}
              <h2 className="text-lg font-semibold capitalize text-tone-white">{plan}</h2>
              <p className="mt-3 text-3xl font-semibold text-tone-white">{price ? t("pricing.perMonth", { price: usd(price) }) : t("pricing.free")}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-tone-200">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden />
                  {t(`pricing.disputes.${plural.select(count)}`, { count })}
                </li>
                {price && (
                  <li className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden />
                    {t("pricing.perDispute", { price: usd(Math.round((price / count) * 100) / 100) })}
                  </li>
                )}
              </ul>
              <div className="mt-6">
                {current ? (
                  <p className="rounded-xl border border-tone-white/10 px-4 py-2.5 text-center text-sm font-semibold text-tone-300">{t("pricing.current")}</p>
                ) : !price ? (
                  <LocalizedLink href="/decide/new" className={`${secondaryButtonClass} w-full`}>
                    {t("pricing.start")}
                  </LocalizedLink>
                ) : signedIn === false ? (
                  <a href={loginHref} className={`${best ? primaryButtonClass : secondaryButtonClass} w-full text-center`}>
                    {t("pricing.signIn")}
                  </a>
                ) : done ? (
                  <p className="px-4 py-2.5 text-center text-sm text-tone-300">{t("pricing.notified")}</p>
                ) : (
                  <button
                    type="button"
                    className={`${best ? primaryButtonClass : secondaryButtonClass} w-full`}
                    disabled={sending || signedIn === null}
                    onClick={() => void notify()}
                  >
                    {t("pricing.notify")}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <p className="text-center text-sm text-tone-300">{t("pricing.soon")}</p>

      <ul className="mx-auto max-w-xl space-y-1.5 text-xs text-tone-400">
        {(["reset", "join", "cancel", "refund", "paddle"] as const).map((key) => (
          <li key={key} className="flex items-start gap-2">
            <span aria-hidden>·</span>
            {t(`pricing.notes.${key}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
