// Asks the real Dreddi judge for each invented dispute and saves the verdicts for the videos.
// Nothing is written to the database. Costs a few cents per dispute.
// Run from reels/: npm run verdicts            (all)
//                  npm run verdicts -- hot-dog (one)

import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { askQuickVerdict } from "../src/lib/ai/askQuickVerdict";
import { DISPUTES } from "./disputes";

const OUT = new URL("./src/verdicts.json", import.meta.url);

(async () => {
  const only = process.argv[2];
  const saved = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
  let total = 0;
  for (const d of DISPUTES.filter((x) => !only || x.id === only)) {
    const answer = await askQuickVerdict({ ...d, lang: d.lang ?? "en" });
    saved[d.id] = { ...d, verdict: answer.verdict };
    total += answer.usage.costUsd;
    console.log(`${d.id}: ${answer.verdict.winner} | ${answer.verdict.short_answer} | $${answer.usage.costUsd.toFixed(3)}, ${answer.usage.webSearches} searches`);
  }
  writeFileSync(OUT, JSON.stringify(saved, null, 2) + "\n");
  console.log(`Total $${total.toFixed(3)}`);
})();
