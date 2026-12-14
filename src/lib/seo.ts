import type { Metadata } from "next";
import { localizePath } from "@/lib/i18n/routing";
import type { Locale } from "@/lib/i18n/locales";
import { casesFor, voteKey } from "@/lib/vote/cases";

// What search engines get: the pages worth finding, each in both languages. Never links that carry a token
// (invites, disputes), accounts, or people's own pages.
export const SITE_ORIGIN = "https://www.dreddi.com";

type Pair = Record<Locale, string>; // the same page's path in each language, without the language prefix

export const INDEXED_PATHS = ["/", "/vote", "/why", "/decide/new", "/promises/new", "/pricing", "/u", "/terms", "/privacy"] as const;

const samePath = (path: string): Pair => ({ en: path, uk: path });

// A dispute has its own id in each language («dishes», «dishes-uk»), whichever of the two is asked for.
export const votePair = (id: string): Pair | null => {
  const key = voteKey(id);
  const find = (locale: Locale) => casesFor(locale).find((item) => voteKey(item.id) === key)?.id;
  const en = find("en");
  const uk = find("uk");
  return en && uk ? { en: `/vote/${en}`, uk: `/vote/${uk}` } : null;
};

const languagesOf = (pair: Pair) => {
  const en = localizePath(pair.en, "en");
  return { en, uk: localizePath(pair.uk, "uk"), "x-default": en };
};

// The page's own address and its other language, so Google shows an American the English one.
export const alternatesFor = (path: string | Pair, locale: Locale): NonNullable<Metadata["alternates"]> => {
  const pair = typeof path === "string" ? samePath(path) : path;
  return { canonical: localizePath(pair[locale], locale), languages: languagesOf(pair) };
};

// What a search result and the browser tab say (agreed 2026-12-14). «Argument» here only: it is the word people
// search with; on the pages themselves it stays «dispute».
const PAGE_TITLES = {
  "/": { en: "Promised? Dreddi knows · Promises and disputes", uk: "Пообіцяв? Dreddi знає · Обіцянки й суперечки" },
  "/vote": { en: "Who's right? Everyday disputes, decided · Dreddi", uk: "Хто правий? Побутові суперечки з вердиктом · Dreddi" },
  "/decide/new": { en: "Settle an argument online · Dreddi", uk: "Розсудити суперечку онлайн · Dreddi" },
  "/promises/new": { en: "Record a promise or a deal · Dreddi", uk: "Зафіксувати обіцянку чи домовленість · Dreddi" },
  "/u": { en: "Public profiles · Dreddi", uk: "Публічні профілі · Dreddi" },
  "/terms": { en: "Terms of Service · Dreddi", uk: "Умови користування · Dreddi" },
  "/privacy": { en: "Privacy Policy · Dreddi", uk: "Політика конфіденційності · Dreddi" },
} satisfies Record<string, Pair>;

export const pageTitle = (path: keyof typeof PAGE_TITLES, locale: Locale) => PAGE_TITLES[path][locale];

export const pageMetadata = (path: keyof typeof PAGE_TITLES, locale: Locale): Metadata => ({
  title: pageTitle(path, locale),
  alternates: alternatesFor(path, locale),
});

export const sitemapEntries = () => {
  const votes = casesFor("en").map((item) => votePair(item.id)).filter((pair): pair is Pair => pair !== null);
  return [...INDEXED_PATHS.map(samePath), ...votes].flatMap((pair) => {
    const languages = Object.fromEntries(Object.entries(languagesOf(pair)).map(([lang, path]) => [lang, `${SITE_ORIGIN}${path}`]));
    return (["en", "uk"] as const).map((locale) => ({ url: `${SITE_ORIGIN}${localizePath(pair[locale], locale)}`, alternates: { languages } }));
  });
};
