import { Crown, Star } from "lucide-react";
import type { BadgePlan } from "@/lib/planBadges";

// The small mark by a subscriber's name: Plus violet to sky with a star, Pro warm gold with a crown; both
// brighter than the site's green, so they stand out. Never inside a dispute or on a verdict: both sides there look the same, so nobody reads the
// judge as siding with whoever pays.
export function PlanBadge({ plan, className = "" }: { plan: BadgePlan; className?: string }) {
  return plan === "pro" ? (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300/70 bg-gradient-to-r from-amber-400/35 to-yellow-300/20 px-2 py-0.5 text-[11px] font-semibold leading-none text-warn-100 ${className}`}
    >
      <Crown className="h-3 w-3" aria-hidden />
      Pro
    </span>
  ) : (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-violet-300/55 bg-gradient-to-r from-violet-400/25 to-sky-400/20 px-2 py-0.5 text-[11px] font-semibold leading-none text-[var(--plus-ink)] ${className}`}
    >
      <Star className="h-3 w-3" aria-hidden />
      Plus
    </span>
  );
}

// A ring around a subscriber's avatar in the same colors as the badge, with a soft glow.
export const planRingClass = (plan: BadgePlan | undefined) =>
  plan === "pro"
    ? "ring-2 ring-amber-300 ring-offset-2 ring-offset-[var(--background)] shadow-[0_0_18px_rgba(251,191,36,0.35)]"
    : plan === "plus"
      ? "ring-2 ring-violet-300 ring-offset-2 ring-offset-[var(--background)] shadow-[0_0_18px_rgba(167,139,250,0.35)]"
      : "";
