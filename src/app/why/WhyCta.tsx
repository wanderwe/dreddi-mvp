"use client";

import { LocalizedLink } from "@/app/components/LocalizedLink";

type WhyCtaProps = {
  label: string;
  disputeLabel: string;
};

// The two actions under the «Why Dreddi» text: full width and stacked on a phone, in a row from md, as on the home page.
// A guest fills the promise first and signs in when creating it; the first dispute needs no sign-up.
export function WhyCta({ label, disputeLabel }: WhyCtaProps) {
  return (
    <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row md:items-center">
      <LocalizedLink
        href="/promises/new"
        className="h-12 w-full rounded-xl bg-emerald-400 px-6 py-3 text-center text-base font-semibold text-slate-950 shadow-lg shadow-accent-500/30 transition hover:translate-y-[-2px] hover:shadow-accent-400/50 md:h-auto md:w-auto"
      >
        {label}
      </LocalizedLink>
      <LocalizedLink
        href="/decide/new"
        className="h-12 w-full rounded-xl border border-tone-white/15 px-6 py-3 text-center text-base font-semibold text-tone-white transition hover:border-accent-300/50 hover:text-accent-200 md:h-auto md:w-auto"
      >
        {disputeLabel}
      </LocalizedLink>
    </div>
  );
}
