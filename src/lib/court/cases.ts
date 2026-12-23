import type { Locale } from "@/lib/i18n/locales";

// The case heard in the courtroom (/court, 2026-12-23): one made-up dispute, the one from the reel. It is not in
// lib/vote/cases.json on purpose: the /vote deck shows Dreddi's verdict and the split right after a vote, and here
// both stay closed until the verdict is announced in the courtroom.

export type CourtSide = "A" | "B";
// Each language is a sitting of its own, with its own number, viewers, votes and, later, verdict: jurors decide on
// the text they read, and the two audiences come from different videos.
export type CourtCase = {
  id: string;
  // Looks like a real case number (lib/ai/caseNumber.ts) but can never be one: those are the start of a UUID, so
  // they have no letters past F. The reel shows the same number.
  number: string;
  question: string;
  names: Record<CourtSide, string>;
  // Whom the button «Слухати …» offers to hear (Ukrainian needs another case of the name).
  hear: Record<CourtSide, string>;
  speeches: { side: CourtSide; text: string }[];
};

export const COURT_CASES: Record<Locale, CourtCase> = {
  uk: {
    id: "lottery",
    number: "7K2M9D",
    question: "Сашко купив лотерейний квиток на гроші Олі й виграв 100 000 гривень. Чий виграш?",
    names: { A: "Оля", B: "Сашко" },
    hear: { A: "Олю", B: "Сашка" },
    speeches: [
      { side: "A", text: "Гроші були мої. Без моїх двохсот гривень не було б ні квитка, ні виграшу." },
      { side: "B", text: "Оля позичила мені двісті гривень. Двісті й поверну, а квиток вибрав я." },
      { side: "A", text: "А якби ти програв, то сказав би: «Ми програли»" },
      { side: "B", text: "А якби я програв, ти все одно попросила б свої двісті назад" },
    ],
  },
  en: {
    id: "lottery-en",
    number: "4T8N2C",
    question: "Jake bought a lottery ticket with Emma’s money and won $10,000. Who gets the prize?",
    names: { A: "Emma", B: "Jake" },
    hear: { A: "Emma", B: "Jake" },
    speeches: [
      { side: "A", text: "It was my money. Without my $20, there’s no ticket and no prize." },
      { side: "B", text: "Emma lent me $20. I’ll pay back the $20, but I picked the ticket." },
      { side: "A", text: "If you’d lost, you’d be saying “we lost”" },
      { side: "B", text: "If I’d lost, you’d still want your $20 back" },
    ],
  },
};

export const courtCaseFor = (lang: string | null | undefined) => COURT_CASES[lang === "en" ? "en" : "uk"];

export const isCourtSide = (value: unknown): value is CourtSide => value === "A" || value === "B";

// «1 глядач» puts people off more than no number at all, so a count shows only from here on.
export const MIN_COUNT_SHOWN = 20;
export const shownCount = (count: number | null) => (count !== null && count >= MIN_COUNT_SHOWN ? count : null);

// What the page may know while the case is open: never who is ahead.
export type CourtState = { mine: CourtSide | null; viewers: number | null; voted: number | null };
