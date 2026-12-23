import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { COURT_CASES, MIN_COUNT_SHOWN, VERDICT_AT, isAnnounced, rule, shownCount, verdictWhen } from "../src/lib/court/cases";
import { VOTE_CASES, voteKey } from "../src/lib/vote/cases";

test("a count below the threshold stays hidden", () => {
  assert.equal(shownCount(0), null);
  assert.equal(shownCount(MIN_COUNT_SHOWN - 1), null);
  assert.equal(shownCount(MIN_COUNT_SHOWN), MIN_COUNT_SHOWN);
  assert.equal(shownCount(null), null);
});

test("the open case is not in the vote deck, which would give its split away", () => {
  const open = Object.values(COURT_CASES).map((item) => item.id);
  assert.ok(!VOTE_CASES.some((item) => open.includes(item.id.replace(/-uk$/, ""))));
});

test("the made-up case number cannot be a real one", () => {
  for (const { number } of Object.values(COURT_CASES)) {
    assert.match(number, /^[0-9A-Z]{6}$/);
    assert.match(number, /[G-Z]/);
  }
});

test("each language is its own sitting: votes and numbers never mix", () => {
  assert.notEqual(voteKey(COURT_CASES.uk.id), voteKey(COURT_CASES.en.id));
  assert.notEqual(COURT_CASES.uk.number, COURT_CASES.en.number);
});

test("both languages hear the same sides in the same order", () => {
  assert.deepEqual(COURT_CASES.uk.speeches.map((s) => s.side), COURT_CASES.en.speeches.map((s) => s.side));
});

test("the majority wins, Dreddi is one of the jury and settles a tie", () => {
  assert.deepEqual(rule({ A: 0, B: 0 }, "B"), { winner: "B", split: { A: 0, B: 1 }, dreddi: "B", tie: false });
  assert.deepEqual(rule({ A: 1, B: 0 }, "B"), { winner: "B", split: { A: 1, B: 1 }, dreddi: "B", tie: true });
  assert.deepEqual(rule({ A: 2, B: 0 }, "B"), { winner: "A", split: { A: 2, B: 1 }, dreddi: "B", tie: false });
});

test("the verdict opens on Sunday, December 27, at 20:00 in Kyiv and not earlier", () => {
  assert.equal(isAnnounced(Date.parse(VERDICT_AT) - 1), false);
  assert.equal(isAnnounced(Date.parse(VERDICT_AT)), true);
  assert.equal(verdictWhen("uk", "Europe/Kyiv"), "у неділю, 27 грудня, о 20:00");
  assert.match(verdictWhen("en", "America/New_York"), /^on Sunday, December 27, at 1:00\sPM$/);
});

test("no client component imports Dreddi's verdict, which would give it away early", () => {
  for (const file of ["CourtHall", "CourtScene", "CourtBanner"]) {
    assert.doesNotMatch(readFileSync(`src/app/court/${file}.tsx`, "utf8"), /court\/(verdicts|server)/);
  }
  assert.doesNotMatch(readFileSync("src/lib/court/cases.ts", "utf8"), /from "\.\/verdicts"/);
});
