// Asks the real Dreddi judge about the newest courtroom case in each language and prints the verdict, which is then kept
// in src/lib/court/verdicts.ts. He gets the same lines the jurors hear and nothing else. Writes nothing.
// Costs a few cents a run. Run: npx jiti scripts/court-verdict.ts   (needs ANTHROPIC_API_KEY in .env.local)
import { readFileSync } from "node:fs";
import { askQuickVerdict } from "../src/lib/ai/askQuickVerdict";
import { COURT_CASES, type CourtSide } from "../src/lib/court/cases";

for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const match = line.match(/^\s*ANTHROPIC_API_KEY\s*=\s*"?([^"\n]*)"?\s*$/);
  if (match) process.env.ANTHROPIC_API_KEY = match[1];
}

void Promise.all(
  (["uk", "en"] as const).map(async (lang) => {
    const { question, names, speeches } = COURT_CASES[lang][0];
    const [position, rebuttal] = [0, 1].map((i) => (side: CourtSide) => speeches.filter((s) => s.side === side)[i].text);
    const { verdict, model, usage } = await askQuickVerdict({
      lang,
      question,
      nicknameA: names.A,
      nicknameB: names.B,
      positionA: position("A"),
      positionB: position("B"),
      rebuttalA: rebuttal("A"),
      rebuttalB: rebuttal("B"),
    });
    return { lang, model, cost: usage.costUsd, searches: usage.webSearches, verdict };
  })
).then((answers) => console.log(JSON.stringify(answers, null, 2)));
