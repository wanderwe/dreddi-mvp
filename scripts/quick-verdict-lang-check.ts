// Same dispute, two languages: does the quick verdict pick the same winner and question type in uk and en,
// and how clean is the Ukrainian? Runs paired disputes (from the reels) through the real judge,
// then asks a separate grader model to list Ukrainian language errors in each uk verdict.
// Calls the real model: about $0.02 to $0.04 per verdict (mostly web searches), not in CI.
// Run: node --env-file=.env.local node_modules/.bin/jiti scripts/quick-verdict-lang-check.ts
//        [--runs 2] [--only christmas-tree] [--langs uk] [--model claude-sonnet-5-5] [--out file.json]
import { writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { askQuickVerdict } from "../src/lib/ai/askQuickVerdict";
import type { QuickDisputeInput, QuickVerdict } from "../src/lib/ai/quickVerdict";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const RUNS = Number(arg("runs") ?? 1);
const LANGS = (arg("langs") ?? "en,uk").split(",") as ("en" | "uk")[];
// Judge model to try instead of the production one, e.g. --model claude-sonnet-5-5.
const MODEL = arg("model");
type Side = Omit<QuickDisputeInput, "lang">;
// Pairs where the answer turns on facts or norms; interpersonal and taste ones agree across languages anyway.
const CASES: Record<string, { en: Side; uk: Side }> = {
  "christmas-tree": {
    en: {
      question: "Real Christmas tree or fake: which is greener?",
      nicknameA: "Emma",
      nicknameB: "Jake",
      positionA: "Real trees are grown on farms, and new ones are planted to replace the ones cut down.",
      positionB: "You buy a fake tree once and it lasts for years.",
    },
    uk: {
      question: "Жива ялинка чи штучна: що екологічніше?",
      nicknameA: "Оля",
      nicknameB: "Макс",
      positionA: "Живі ялинки вирощують на фермах, і замість зрізаних садять нові.",
      positionB: "Штучну купуєш один раз, і вона служить роками.",
    },
  },
  "plane-seat": {
    en: {
      question: "Is it rude to recline your seat on a plane?",
      nicknameA: "Jake",
      nicknameB: "Mia",
      positionA: "I paid for the seat. The button is there for a reason, so I can use it.",
      positionB: "On a short flight, while I'm eating? At least ask the person behind you first.",
    },
    uk: {
      question: "Чи неввічливо відкидати спинку крісла в літаку?",
      nicknameA: "Андрій",
      nicknameB: "Катя",
      positionA: "Я заплатив за місце. Кнопка там не просто так, тож я можу нею користуватися.",
      positionB: "На короткому рейсі, поки я їм? Хоча б спитай того, хто сидить позаду.",
    },
  },
  "hot-dog": {
    en: {
      question: "Is a hot dog a sandwich?",
      nicknameA: "Mike",
      nicknameB: "Lily",
      positionA: "Meat inside bread. That's literally what a sandwich is.",
      positionB: "Nobody walks into a restaurant and orders a sandwich expecting a hot dog.",
    },
    uk: {
      question: "Хот-дог це сендвіч?",
      nicknameA: "Максим",
      nicknameB: "Оля",
      positionA: "М'ясо всередині хліба. Це буквально і є сендвіч.",
      positionB: "Ніхто не замовляє в ресторані сендвіч, щоб отримати хот-дог.",
    },
  },
  "after-six": {
    en: {
      question: "Is eating after 6 pm bad for you?",
      nicknameA: "Mark",
      nicknameB: "Emily",
      positionA: "Everything you eat after 6 turns into fat. In the evening your body stops burning energy.",
      positionB: "What matters is how much you eat in a day, not what time it is.",
    },
    uk: {
      question: "Чи шкідливо їсти після шостої вечора?",
      nicknameA: "Олег",
      nicknameB: "Іра",
      positionA: "Після шостої все йде в жир. Увечері організм уже не витрачає енергію.",
      positionB: "Важить, скільки ти з'їв за день, а не о котрій годині.",
    },
  },
};
const PAIRS = (arg("only") ?? Object.keys(CASES).join(",")).split(",");
const GRADER_MODEL = "claude-sonnet-5-5";
// Sonnet 5.5 $2 / $10 per million tokens. The judge cost printed for a --model run is at Haiku prices
// (estimateCostUsd): multiply its token part by 20 for Sonnet 5.5.
const graderCost = (u: Anthropic.Usage) => (u.input_tokens * 2 + u.output_tokens * 10) / 1_000_000;

const GradeSchema = z.object({
  errors: z
    .array(z.object({ quote: z.string(), fix: z.string(), kind: z.enum(["grammar", "spelling", "calque", "wording", "spacing"]) }))
    .describe("Every real Ukrainian language error; empty if the text is clean"),
});

async function gradeUkrainian(client: Anthropic, v: QuickVerdict) {
  const text = [v.short_answer, v.explanation, v.nuance ?? "", v.share_text].join("\n\n");
  const response = await client.messages.parse({
    model: GRADER_MODEL,
    max_tokens: 4000,
    system:
      "You are a strict editor of modern standard Ukrainian. List every real error in the text: grammar (case, gender, agreement), spelling, missing spaces, Russianisms and calques from English or Russian, and wording no native editor would accept. List only what is wrong, not alternatives you prefer when the original is also correct («увечері» and «ввечері» are both fine). The house style has no long dashes (—), so never flag a missing dash. Ignore proper names and quoted source titles.",
    messages: [{ role: "user", content: `<text>\n${text}\n</text>` }],
    output_config: { effort: "low", format: zodOutputFormat(GradeSchema) },
  });
  return { errors: response.parsed_output?.errors ?? [], cost: graderCost(response.usage) };
}

type Row = {
  pair: string;
  lang: "uk" | "en";
  run: number;
  question_type: string;
  winner: string;
  short_answer: string;
  verdict: QuickVerdict;
  searchQueries: string[];
  ukErrors?: { quote: string; fix: string; kind: string }[];
  cost: number;
};

async function main() {
  const client = new Anthropic();
  const rows: Row[] = [];
  for (const pair of PAIRS) {
    for (const lang of LANGS) {
      const dispute = CASES[pair]?.[lang];
      if (!dispute) throw new Error(`No case ${pair}`);
      for (let run = 1; run <= RUNS; run++) {
        const answer = await askQuickVerdict({ ...dispute, lang }, { model: MODEL });
        const v = answer.verdict;
        const row: Row = {
          pair,
          lang,
          run,
          question_type: v.question_type,
          winner: v.winner,
          short_answer: v.short_answer,
          verdict: v,
          searchQueries: answer.searchQueries ?? [],
          cost: answer.usage.costUsd,
        };
        if (lang === "uk") {
          const grade = await gradeUkrainian(client, v);
          row.ukErrors = grade.errors;
          row.cost += grade.cost;
        }
        rows.push(row);
        console.log(
          `${pair} ${lang}#${run}: ${v.question_type} ${v.winner} | ${v.short_answer}\n  searched: ${(answer.searchQueries ?? []).join(" ; ") || "-"}` +
            (row.ukErrors ? `\n  uk errors (${row.ukErrors.length}): ${row.ukErrors.map((e) => `«${e.quote}» → «${e.fix}»`).join("; ")}` : "") +
            `\n  $${row.cost.toFixed(3)}`
        );
      }
    }
  }

  console.log("\nSummary");
  for (const pair of PAIRS) {
    const of = (lang: string) => rows.filter((r) => r.pair === pair && r.lang === lang);
    const fmt = (rs: Row[]) => rs.map((r) => `${r.question_type}/${r.winner}`).join(", ");
    const winners = new Set(rows.filter((r) => r.pair === pair).map((r) => r.winner));
    console.log(`${winners.size === 1 ? "✓" : "✗"} ${pair}: en [${fmt(of("en"))}]  uk [${fmt(of("uk"))}]`);
  }
  const uk = rows.filter((r) => r.lang === "uk");
  const errors = uk.reduce((n, r) => n + (r.ukErrors?.length ?? 0), 0);
  const searches = rows.flatMap((r) => r.searchQueries);
  const cyrillic = searches.filter((q) => /[а-яіїєґ]/i.test(q)).length;
  console.log(`Ukrainian errors: ${errors} in ${uk.length} verdicts (${(errors / Math.max(uk.length, 1)).toFixed(1)} each)`);
  console.log(`Searches: ${searches.length}, in Cyrillic: ${cyrillic}`);
  console.log(`Total $${rows.reduce((n, r) => n + r.cost, 0).toFixed(3)}`);

  const out = arg("out");
  if (out) writeFileSync(out, JSON.stringify(rows, null, 2) + "\n");
}

void main();
