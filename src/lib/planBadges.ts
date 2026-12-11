import { useEffect, useState } from "react";
import { supabaseOptional as supabase } from "@/lib/supabaseClient";

// The paid plan of public profiles, for the badge by their name (view public_plan_badges: plus or pro
// only). One request for the handles on screen; a handle missing from the result has no badge.
export type BadgePlan = "plus" | "pro";

export function usePlanBadges(handles: string[]): Record<string, BadgePlan> {
  const [badges, setBadges] = useState<Record<string, BadgePlan>>({});
  const key = [...new Set(handles)].sort().join("|");
  useEffect(() => {
    const list = key ? key.split("|") : [];
    if (!supabase || list.length === 0) return;
    let cancelled = false;
    void supabase
      .from("public_plan_badges")
      .select("handle,plan")
      .in("handle", list)
      .then(({ data }) => {
        if (cancelled || !data) return;
        const rows = data as { handle: string; plan: string }[];
        setBadges((prev) => {
          const next = { ...prev };
          for (const row of rows) if (row.plan === "plus" || row.plan === "pro") next[row.handle] = row.plan;
          return next;
        });
      });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return badges;
}
