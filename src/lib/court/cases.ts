import type { Locale } from "@/lib/i18n/locales";

// The cases heard in the courtroom (/court): made-up disputes, the newest first. They are not in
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
  // Votes count from votesFrom (earlier ones are the owner's own tests) until verdictAt, when the ruling opens by itself.
  votesFrom: string;
  verdictAt: string;
  // The real judge found nothing to rule on (a matter between two people), so only the jurors vote.
  juryOnly?: true;
};

const LOTTERY = { votesFrom: "2026-12-23T20:42:00+02:00", verdictAt: "2026-12-27T20:00:00+02:00" };
const SERIES = { votesFrom: "2026-12-31T00:00:00+02:00", verdictAt: "2027-01-10T20:00:00+02:00", juryOnly: true } as const;

export const COURT_CASES: Record<Locale, CourtCase[]> = {
  uk: [{
    ...SERIES,
    id: "series",
    number: "3M6H9K",
    question: "Домовились дивитися серіал разом, а Макс сам додивився фінал. Він порушив домовленість?",
    names: { A: "Ліна", B: "Макс" },
    hear: { A: "Ліну", B: "Макса" },
    speeches: [
      { side: "A", text: "Ми домовились дивитися разом. Я чекала на фінал два тижні, а ти вже знаєш, чим усе скінчилось." },
      { side: "B", text: "Ти двічі заснула на середині. Скільки ще я мав чекати?" },
      { side: "A", text: "Я заснула, бо працювала допізна. Один вечір міг і зачекати." },
      { side: "B", text: "Я ж нічого не розповів. І готовий подивитися ще раз разом із тобою." },
    ],
  }, {
    ...LOTTERY,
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
  }],
  en: [{
    ...SERIES,
    id: "series-en",
    number: "8R5P2D",
    question: "They agreed to watch the show together, but Ben watched the finale alone. Did he break the deal?",
    names: { A: "Mia", B: "Ben" },
    hear: { A: "Mia", B: "Ben" },
    speeches: [
      { side: "A", text: "We agreed to watch it together. I waited two weeks for the finale, and you already know how it ends." },
      { side: "B", text: "You fell asleep halfway through, twice. How long was I supposed to wait?" },
      { side: "A", text: "I fell asleep because I’d worked late. You could have waited one more night." },
      { side: "B", text: "I didn’t spoil anything. And I’m happy to watch it again with you." },
    ],
  }, {
    ...LOTTERY,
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
  }],
};

export const findCourtCase = (id: unknown) => [...COURT_CASES.uk, ...COURT_CASES.en].find((item) => item.id === id);

export const isCourtSide = (value: unknown): value is CourtSide => value === "A" || value === "B";

// «1 глядач» puts people off more than no number at all, so a count shows only from here on.
export const MIN_COUNT_SHOWN = 20;
export const shownCount = (count: number | null) => (count !== null && count >= MIN_COUNT_SHOWN ? count : null);

export const isAnnounced = ({ verdictAt }: CourtCase, now = Date.now()) => now >= Date.parse(verdictAt);

const WEEKDAYS_UK = ["у неділю", "у понеділок", "у вівторок", "у середу", "у четвер", "у п’ятницю", "у суботу"];
// «у неділю, 27 грудня, о 20:00», in the reader's own time zone.
export function verdictWhen(locale: Locale, verdictAt: string, timeZone?: string) {
  const at = new Date(verdictAt);
  const part = (lang: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...options, timeZone }).format(at);
  if (locale === "en") {
    return `on ${part("en-US", { weekday: "long", month: "long", day: "numeric" })}, at ${part("en-US", { hour: "numeric", minute: "2-digit" })}`;
  }
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(part("en-US", { weekday: "short" }));
  const time = part("uk-UA", { hour: "2-digit", minute: "2-digit" });
  return `${WEEKDAYS_UK[weekday]}, ${part("uk-UA", { month: "long", day: "numeric" })}, ${time.startsWith("11") ? "об" : "о"} ${time}`;
}

export type CourtRuling = {
  // Null when the votes are even and Dreddi has no vote of his own in this case.
  winner: CourtSide | null;
  // Dreddi's vote is in the split, as one of the jury.
  split: Record<CourtSide, number>;
  dreddi: CourtSide | null;
  tie: boolean;
  why: string;
  nuance: string;
};

// The side with more votes wins; when they are even, Dreddi's own vote decides, as the head of the court.
export function rule(jurors: Record<CourtSide, number>, dreddi: CourtSide | null): Pick<CourtRuling, "winner" | "split" | "dreddi" | "tie"> {
  const split = dreddi ? { ...jurors, [dreddi]: jurors[dreddi] + 1 } : jurors;
  const tie = split.A === split.B;
  return { winner: tie ? dreddi : split.A > split.B ? "A" : "B", split, dreddi, tie };
}

// While the case is open the page never knows who is ahead: the ruling is null until it is announced.
// late: this browser voted after the announcement, so its vote is not in the split.
export type CourtState = {
  mine: CourtSide | null;
  late: boolean;
  viewers: number | null;
  voted: number | null;
  ruling: CourtRuling | null;
};
