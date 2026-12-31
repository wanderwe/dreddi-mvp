import type { Metadata } from "next";
import { COURT_CASES, isAnnounced } from "@/lib/court/cases";
import { getMessages } from "@/lib/i18n/getMessages";
import type { Locale } from "@/lib/i18n/locales";
import { localizePath } from "@/lib/i18n/routing";
import { createTranslator } from "@/lib/i18n/t";
import { SITE_ORIGIN, alternatesFor } from "@/lib/seo";

// In messengers the link shows the newest case. The page is not in the sitemap: it holds a few made-up cases from the reels.
export function buildCourtMetadata(locale: Locale): Metadata {
  const [newest] = COURT_CASES[locale];
  const title = createTranslator(locale, getMessages(locale))(isAnnounced(newest) ? "court.titleRuled" : "court.title");
  const description = newest.question;
  return {
    title: `${title} · Dreddi`,
    description,
    alternates: alternatesFor("/court", locale),
    openGraph: { title, description, type: "website", url: `${SITE_ORIGIN}${localizePath("/court", locale)}`, siteName: "Dreddi" },
    twitter: { card: "summary", title, description },
  };
}
