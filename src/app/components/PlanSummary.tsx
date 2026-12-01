"use client";

import { LocalizedLink } from "@/app/components/LocalizedLink";
import { SheetClose } from "@/app/components/ui/sheet";
import { secondaryButtonClass, useAllowance } from "@/app/decide/shared";
import { useT } from "@/lib/i18n/I18nProvider";

// In profile settings: the person's plan and disputes used this month,
// with a link to the plans. Hidden while limits are off (PLAN_LIMITS_ENABLED=false).
export function PlanSummary() {
  const t = useT();
  const allowance = useAllowance(true);
  if (!allowance?.limited || allowance.signInRequired) return null;
  const { plan, used, limit } = allowance;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-tone-white/10 py-3 sm:rounded-2xl sm:border sm:bg-tone-white/5 sm:px-4">
      <div className="space-y-0.5">
        <div className="text-sm font-semibold text-tone-white">
          {t("profileSettings.plan.title")}: <span className="capitalize">{plan}</span>
        </div>
        <p className="text-xs text-tone-300">
          {limit === null ? t("profileSettings.plan.unlimited") : t("profileSettings.plan.used", { used: Math.min(used, limit), limit })}
        </p>
      </div>
      {plan !== "admin" && (
        // The panel lives in a sheet: closing it on the click shows the pricing page instead of leaving it behind.
        <SheetClose asChild>
          <LocalizedLink href="/pricing" className={`${secondaryButtonClass} py-2`}>
            {t(plan === "free" ? "profileSettings.plan.more" : "profileSettings.plan.change")}
          </LocalizedLink>
        </SheetClose>
      )}
    </div>
  );
}
