import type { Metadata } from "next";
import { PageShell } from "@/app/decide/shared";
import { getMessages } from "@/lib/i18n/getMessages";
import { createTranslator } from "@/lib/i18n/t";
import { localizePath } from "@/lib/i18n/routing";
import type { Locale } from "@/lib/i18n/locales";
import { alternatesFor, pageTitle, votePair } from "@/lib/seo";
import { casesFor, voteKey } from "@/lib/vote/cases";
import { VoteList } from "./VoteList";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.dreddi.com";
const langOf = (locale: Locale) => (locale === "en" ? "en" : "uk");
// By either language's id: a link to «dishes» opened in Ukrainian shows the Ukrainian «dishes-uk».
const caseIn = (locale: Locale, id?: string) => (id ? casesFor(langOf(locale)).find((item) => voteKey(item.id) === voteKey(id)) : undefined);

export function buildVoteMetadata(locale: Locale, caseId?: string): Metadata {
  const t = createTranslator(locale, getMessages(locale));
  const item = caseIn(locale, caseId);
  const title = item ? item.question : t("vote.title");
  const description = t("vote.subtitle");
  const url = new URL(localizePath(item ? `/vote/${item.id}` : "/vote", locale), SITE_URL).toString();
  // In messengers the link shows the dispute itself, never the verdict, instead of the site's general text.
  return {
    title: item ? title : pageTitle("/vote", locale),
    description,
    alternates: alternatesFor((item && votePair(item.id)) ?? "/vote", locale),
    openGraph: { title, description, type: "website", url, siteName: "Dreddi" },
    twitter: { card: "summary", title, description },
  };
}

// The list, with the dispute a link points at (a reel, a share) first.
export function VotePageContent({ locale, caseId }: { locale: Locale; caseId?: string }) {
  const t = createTranslator(locale, getMessages(locale));
  const all = casesFor(langOf(locale));
  const first = caseIn(locale, caseId);
  const cases = first ? [first, ...all.filter((item) => item !== first)] : all;
  return (
    <PageShell>
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-tone-white sm:text-4xl">{t("vote.title")}</h1>
        <p className="text-sm text-tone-300 sm:text-base">{t("vote.subtitle")}</p>
      </header>
      <VoteList cases={cases} />
    </PageShell>
  );
}
