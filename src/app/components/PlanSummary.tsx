"use client";

import { ChevronDown } from "lucide-react";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { SheetClose } from "@/app/components/ui/sheet";
import { secondaryButtonClass, useAllowance } from "@/app/decide/shared";
import { useT } from "@/lib/i18n/I18nProvider";

// In profile settings, a section like the ones above it: «Тариф» opens to the plan, disputes used this
// month and a button to /pricing that closes the panel (it lives in a sheet). The admin has nothing to
// change, so no button. Hidden while limits are off (PLAN_LIMITS_ENABLED=false).

const planName = (plan: string) => plan.charAt(0).toUpperCase() + plan.slice(1);

export function PlanSummary({ open, onOpen }: { open: boolean; onOpen: () => void }) {
  const t = useT();
  const allowance = useAllowance(true);
  if (!allowance?.limited || allowance.signInRequired) return null;
  const { plan, used, limit } = allowance;

  return (
    <div className="border-t border-tone-white/10 bg-transparent sm:rounded-2xl sm:border sm:bg-tone-white/5">
      <button
        type="button"
        onClick={onOpen}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-4 py-3 text-left transition hover:bg-tone-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface-popover)] active:bg-tone-white/10 sm:px-4"
      >
        <div className="text-sm font-semibold text-tone-white">{t("profileSettings.plan.title")}</div>
        <ChevronDown className={`h-4 w-4 text-tone-200 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className={`overflow-hidden pb-5 transition-opacity duration-300 sm:px-4 sm:pb-4 ${open ? "opacity-100" : "opacity-0"}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5">
              <div className="text-sm font-medium text-tone-white">{planName(plan)}</div>
              <p className="text-xs text-tone-300">
                {limit === null ? t("profileSettings.plan.unlimited") : t("profileSettings.plan.used", { used: Math.min(used, limit), limit })}
              </p>
            </div>
            {plan !== "admin" && (
              <SheetClose asChild>
                <LocalizedLink href="/pricing" className={`${secondaryButtonClass} py-2`}>
                  {t(plan === "free" ? "profileSettings.plan.more" : "profileSettings.plan.change")}
                </LocalizedLink>
              </SheetClose>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
