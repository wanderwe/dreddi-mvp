import type { CourtSide } from "./cases";

// Server only, never import from a client component: the page must not carry Dreddi's vote before it is announced.
// The real judge's answers (scripts/court-verdict.ts, claude-haiku-5-5; the lottery 2026-12-23), one run per language, not picked
// from several. Shortened, not rewritten: the closing remarks on other possible agreements are left out.
export const COURT_VERDICTS: Record<string, { side: CourtSide | null; why: string; nuance: string }> = {
  // 2026-12-31: "undecidable", a matter between the two of them, so he has no vote (juryOnly).
  series: {
    side: null,
    why: "Домовленість дивитися разом була, і Макс подивився фінал без Ліни. Чи це порушення, залежить від того, що саме вони мали на увазі, як довго чекали і що було між ними сказано. Це стосунки, а не факт, який можна перевірити джерелами.",
    nuance: "Ліна має рацію, що домовленість була спільною, і її очікування два тижні важливі. Макс також має слушний аргумент: Ліна двічі заснула, і він не міг чекати без кінця.",
  },
  "series-en": {
    side: null,
    why: "The question turns on the terms of a private agreement: whether it covered waiting for each other, and for how long. This is about the relationship, so it is not for a verdict here.",
    nuance: "Mia’s point stands: a shared viewing was the agreement, and waiting two weeks is a real effort. Ben’s point also stands: repeated sleep during episodes made the wait feel open-ended, and he offered to rewatch together.",
  },
  lottery: {
    side: "B",
    why: "За статтею 1046 Цивільного кодексу України за договором позики одна сторона передає у власність другій гроші, тож позичальник стає їх власником. Сашко стверджує, що двісті гривень були позикою, а Оля не заперечує саме позику, її аргумент «гроші були мої» цього не спростовує. Тому виграш є Сашковим, а двісті гривень він має повернути.",
    nuance: "Оля має рацію в тому, що без її грошей не було б ні квитка, ні виграшу. Тому домовитися про частку від виграшу як про визнання її внеску було б розумним компромісом, хоча закон прямо не вимагає цього.",
  },
  "lottery-en": {
    side: "B",
    why: "Under the general property rule, money handed over as a loan becomes the borrower’s, so the winnings go to the person who owns the ticket. Jake says Emma lent him the $20, and Emma does not dispute that, only that it was her money. Her point that no money means no ticket is about cause, not ownership.",
    nuance: "Emma has a fair point that the $20 was her money and Jake owes it back in full.",
  },
};
