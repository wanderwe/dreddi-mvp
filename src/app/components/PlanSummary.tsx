"use client";

import { ChevronRight } from "lucide-react";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { SheetClose } from "@/app/components/ui/sheet";
import { useAllowance } from "@/app/decide/shared";
import { useT } from "@/lib/i18n/I18nProvider";

// In profile settings, a row the height of the sections above: «Тариф» on the left, the plan and disputes
// used this month on the right. It opens /pricing and closes the panel (it lives in a sheet); the admin
// has nothing to change, so their row is not a link. Hidden while limits are off (PLAN_LIMITS_ENABLED=false).

const rowClass =
  "flex w-full items-center justify-between gap-4 py-3 text-left sm:px-4";
const planName = (plan: string) => plan.charAt(0).toUpperCase() + plan.slice(1);

export function PlanSummary() {
  const t = useT();
  const allowance = useAllowance(true);
  if (!allowance?.limited || allowance.signInRequired) return null;
  const { plan, used, limit } = allowance;
  const status = `${planName(plan)} · ${
    limit === null ? t("profileSettings.plan.unlimited") : t("profileSettings.plan.used", { used: Math.min(used, limit), limit })
  }`;
  const content = (
    <>
      <span className="text-sm font-semibold text-tone-white">{t("profileSettings.plan.title")}</span>
      <span className="flex items-center gap-2 text-sm text-tone-300">
        {status}
        {plan !== "admin" && <ChevronRight className="h-4 w-4 text-tone-200" aria-hidden />}
      </span>
    </>
  );

  return (
    <div className="border-t border-tone-white/10 bg-transparent sm:rounded-2xl sm:border sm:bg-tone-white/5">
      {plan === "admin" ? (
        <div className={rowClass}>{content}</div>
      ) : (
        <SheetClose asChild>
          <LocalizedLink
            href="/pricing"
            className={`${rowClass} cursor-pointer transition hover:bg-tone-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 active:bg-tone-white/10 sm:rounded-2xl`}
          >
            {content}
          </LocalizedLink>
        </SheetClose>
      )}
    </div>
  );
}
