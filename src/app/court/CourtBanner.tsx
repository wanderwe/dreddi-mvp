"use client";

import { ArrowRight } from "lucide-react";
import { LocalizedLink } from "@/app/components/LocalizedLink";
import { useT } from "@/lib/i18n/I18nProvider";

// The way into the courtroom, first on the home page: TikTok has no tappable link, so people from the reel type
// dreddi.com and must see the way in at once. The text is about the hall, not a case, so it stays true whichever
// case is on. One thin line, not a card with a button: the page's own main button stays the only one. Dark like
// the hall, in both themes.
export function CourtBanner() {
  const t = useT();
  return (
    <div className="relative mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
      <LocalizedLink
        href="/court"
        className="group flex min-h-11 items-center justify-between gap-2 rounded-2xl border border-[#5fe0ae]/35 bg-[linear-gradient(90deg,#174138,#0a1a1f_60%,#04070b)] px-3.5 py-2.5 text-[13px] leading-snug tracking-[-0.01em] text-balance text-[#c3cede] transition hover:border-[#5fe0ae]/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5fe0ae] sm:px-4 sm:text-base sm:tracking-normal"
      >
        <span>
          <span className="font-semibold text-white">{t("court.doorTitle")}:</span> {t("court.banner")}
        </span>
        <ArrowRight className="h-4 w-4 shrink-0 text-[#5fe0ae] transition group-hover:translate-x-0.5" aria-hidden />
      </LocalizedLink>
    </div>
  );
}
