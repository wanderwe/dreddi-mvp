import type { Locale } from "@/lib/i18n/locales";
import type { CourtSide } from "./cases";

// Server only, never import from a client component: the page must not carry Dreddi's vote before it is announced.
// The real judge's answers (scripts/court-verdict.ts, claude-haiku-5-5, 2026-12-23), one run per language, not picked
// from several. Shortened, not rewritten: the closing remarks on other possible agreements are left out.
export const COURT_VERDICTS: Record<Locale, { side: CourtSide; why: string; nuance: string }> = {
  uk: {
    side: "B",
    why: "За статтею 1046 Цивільного кодексу України за договором позики одна сторона передає у власність другій гроші, тож позичальник стає їх власником. Сашко стверджує, що двісті гривень були позикою, а Оля не заперечує саме позику, її аргумент «гроші були мої» цього не спростовує. Тому виграш є Сашковим, а двісті гривень він має повернути.",
    nuance: "Оля має рацію в тому, що без її грошей не було б ні квитка, ні виграшу. Тому домовитися про частку від виграшу як про визнання її внеску було б розумним компромісом, хоча закон прямо не вимагає цього.",
  },
  en: {
    side: "B",
    why: "Under the general property rule, money handed over as a loan becomes the borrower’s, so the winnings go to the person who owns the ticket. Jake says Emma lent him the $20, and Emma does not dispute that, only that it was her money. Her point that no money means no ticket is about cause, not ownership.",
    nuance: "Emma has a fair point that the $20 was her money and Jake owes it back in full.",
  },
};
