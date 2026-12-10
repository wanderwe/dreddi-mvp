# Quick verdict: same dispute, different winner in uk and en (2026-12-10)

Trigger: «Жива ялинка чи штучна: що екологічніше?» got winner A in English and "both" twice in Ukrainian, with grammar errors in the Ukrainian text (reels `christmas-tree` / `christmas-tree-uk`).

## Cause

The prompt is the same for both languages (English system prompt, "Write every text field in Ukrainian" at the end). The model is `claude-haiku-5-5` at effort medium, with default sampling (Haiku 5.5 rejects any other temperature). Language is detected from the text and passed in correctly.

- **Not the search language.** In Ukrainian disputes the judge already searches in English: 21 of 22 searches in all runs; the one Cyrillic search was an extra one on hot-dog. Both languages read the same studies.
- **The winner wobbles within each language.** Before the change, the tree question gave en: A (reels run), neither, both; uk: both, both (reels), both, A. The question is borderline: a fake tree is greener only if kept roughly 5 to 20 years, and households keep one about 6. The prompt had no rule for "depends on a condition", so the model picked between A, both and neither at random. The uk/en split was this noise; the other paired disputes (plane-seat, hot-dog, after-six, great-wall, split-bill, dishes, new-year) agree across languages.
- **Ukrainian errors come from Haiku writing Ukrainian.** About 4 to 5 flagged errors per verdict (the grader overcounts style; real ones include «яку служать роками», an English "people" left in the text, «Обидва мають рацію» for a man and a woman). Sonnet 5.5 with the new prompt was not clearly cleaner by the grader count (4.3 per verdict) and costs about 8 times more per verdict (about $0.15 vs $0.02), so a model switch is not proposed.

## Change (branch `judge-uk-consistency`, not deployed)

`src/lib/ai/quickVerdict.ts`:
1. Fact questions: when the answer depends on a condition, decide by the typical case the sources describe and name the condition; "both" or "neither" only when there is no typical case. This changes en verdicts too.
2. One line: the language changes only the words, never the question type, winner or facts.
3. Ukrainian only: a short style block with the errors actually seen (case and agreement, declining nicknames, spaces around them, «обоє», no English words, «йдеться», «порівнянний», «від 7 до 20 років», «вердикт» not «вирок»).

`src/lib/ai/askQuickVerdict.ts`: returns the search queries, and accepts an optional model for checks. Production behaviour unchanged apart from the prompt.

## Results (`scripts/quick-verdict-lang-check.ts`)

| | before | after |
|---|---|---|
| tree, en ×2 | neither, both | A, A |
| tree, uk ×2 | both, A | A, A |
| plane-seat / hot-dog / after-six | both / both / B, same in en and uk | same in uk |
| flagged uk errors, 5 verdicts | 24 (4.8 each) | 13 (2.6 each) |

Small sample (4 runs per language on the tree), not proof. Some errors remain after the change («ви беретеш», «два або більше скибочок»). Not run after the change: `scripts/quick-verdict-eval.ts` (fact, injection, length bias, taste, interpersonal, reviews), which should pass before this ships.
