import assert from "node:assert/strict";
import test from "node:test";

import { COURT_CASES, MIN_COUNT_SHOWN, shownCount } from "../src/lib/court/cases";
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
