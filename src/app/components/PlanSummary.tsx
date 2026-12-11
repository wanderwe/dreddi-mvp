"use client";

import { PlanBadge } from "@/app/components/PlanBadge";
import { ChevronDown } from "lucide-react";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { SheetClose } from "@/app/components/ui/sheet";
import { useState } from "react";
import {
  decideFetch,
  secondaryButtonClass,
  useAllowance,
} from "@/app/decide/shared";
import { PLAN_PRICES_USD } from "@/lib/billing/plans";
import { useLocale, useT } from "@/lib/i18n/I18nProvider";

// In profile settings, a section like the ones above it: «Тариф» opens to the plan, disputes used this
// month and a button to /pricing that closes the panel (it lives in a sheet), and, for a subscriber,
// also «Керувати підпискою» to the payment provider's portal. The admin has nothing to change, so only «Переглянути тарифи». Hidden while limits are off (PLAN_LIMITS_ENABLED=false); while loading, shown with a spinner and closed.

const planName = (plan: string) => plan.charAt(0).toUpperCase() + plan.slice(1);

export function PlanSummary({
  open,
  onOpen,
}: {
  open: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const allowance = useAllowance(true);
  const [opening, setOpening] = useState(false);
  // Until the plan has loaded, «Тариф» is already in its place with a spinner, but does not open.
  if (allowance === null) {
    return (
      <div className="border-t border-tone-white/10 bg-transparent sm:rounded-2xl sm:border sm:bg-tone-white/5">
        <button
          type="button"
          disabled
          aria-busy="true"
          className="flex w-full cursor-wait items-center justify-between gap-4 py-3 text-left sm:px-4"
        >
          <div className="text-sm font-semibold text-tone-white">
            {t("profileSettings.plan.title")}
          </div>
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-tone-white/20 border-t-tone-white"
            aria-hidden
          />
        </button>
      </div>
    );
  }
  if (!allowance.limited || allowance.signInRequired) return null;
  const { plan, used, limit, billing } = allowance;
  // The billing lines name the plan the subscription pays for (the profile may say admin).
  const paidPlan = billing?.plan ?? plan;
  const price = PLAN_PRICES_USD[paidPlan];
  const day = (iso: string) =>
    new Intl.DateTimeFormat(locale === "en" ? "en-US" : "uk-UA", {
      day: "numeric",
      month: "long",
    }).format(new Date(iso));
  // A subscriber also sees when the next payment is due, or until when a cancelled plan lasts.
  const billingLine = !billing
    ? null
    : billing.pastDue
      ? t("profileSettings.plan.pastDue")
      : billing.endsAt
        ? t("profileSettings.plan.ends", { plan: planName(paidPlan), date: day(billing.endsAt) })
        : billing.nextAt && price
          ? t("profileSettings.plan.next", { price: `$${price.toFixed(2)}`, date: day(billing.nextAt) })
          : null;

  // Creem's customer portal (cancel, card, invoices): a one-off link, opened in this tab.
  const manage = async () => {
    setOpening(true);
    const res = await decideFetch("/api/creem/portal", {
      method: "POST",
    }).catch(() => null);
    const body = res?.ok ? ((await res.json()) as { url?: string }) : null;
    if (body?.url) window.location.href = body.url;
    else setOpening(false);
  };

  return (
    <div className="border-t border-tone-white/10 bg-transparent sm:rounded-2xl sm:border sm:bg-tone-white/5">
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-4 py-3 text-left transition hover:bg-tone-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-popover)] active:bg-tone-white/10 sm:px-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-tone-white">
          {t("profileSettings.plan.title")}
          {(paidPlan === "plus" || paidPlan === "pro") && <PlanBadge plan={paidPlan} />}
        </div>
        <ChevronDown
          className={`h-4 w-4 text-tone-200 transition ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <div
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div
          className={`overflow-hidden pb-5 transition-opacity duration-300 sm:px-4 sm:pb-4 ${open ? "opacity-100" : "opacity-0"}`}
        >
          <div className="flex flex-col gap-3 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="text-sm font-medium text-tone-white">
                {planName(plan)}
              </div>
              <p className="text-xs text-tone-300">
                {limit === null
                  ? t("profileSettings.plan.unlimited")
                  : // What the count went on, once part of it was arbitration: so a case does not surprise.
                    // While a payment is due, the limit is per paid period and starts again with it.
                    allowance.arbitration > 0 && used <= limit
                    ? t(billing?.nextAt ? "profileSettings.plan.usedSplitPaid" : "profileSettings.plan.usedSplit", {
                        used,
                        limit,
                        disputes: used - allowance.arbitration,
                        cases: allowance.arbitration,
                      })
                    : t(billing?.nextAt ? "profileSettings.plan.usedPaid" : "profileSettings.plan.used", {
                        used: Math.min(used, limit),
                        limit,
                      })}
              </p>
              {billingLine && (
                <p
                  className={`text-xs ${billing?.pastDue ? "text-amber-300" : "text-tone-300"}`}
                >
                  {billingLine}
                </p>
              )}
              {/* The support address inside the signed-in part of the site, where payment providers look for it. */}
              <p className="text-xs text-tone-400">
                {t("profileSettings.plan.support")}{" "}
                <a href="mailto:support@dreddi.com" className="text-tone-200 underline-offset-4 hover:text-accent-200 hover:underline">
                  support@dreddi.com
                </a>
              </p>
            </div>
            {/* A subscriber changes the plan on /pricing (Plus ↔ Pro, with the charge shown first) and the
                card, invoices or cancellation in the payment provider's portal. */}
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <SheetClose asChild>
                <LocalizedLink
                  href="/pricing"
                  className={`${secondaryButtonClass} w-full py-2 sm:w-auto`}
                >
                  {t(
                    plan === "free"
                      ? "profileSettings.plan.more"
                      : plan === "admin"
                        ? "profileSettings.plan.view"
                        : "profileSettings.plan.change",
                  )}
                </LocalizedLink>
              </SheetClose>
              {allowance.subscribed && (
                <button
                  type="button"
                  className={`${secondaryButtonClass} w-full py-2 sm:w-auto`}
                  disabled={opening}
                  onClick={() => void manage()}
                >
                  {t("profileSettings.plan.manage")}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
