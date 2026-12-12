import test from "node:test";
import assert from "node:assert/strict";
import { formatStreakLine } from "../src/lib/formatStreakLine";

const cases = [0, 1, 2, 3, 4, 5, 11, 12, 14, 15, 21, 22, 25, 101, 111];

test("formatStreakLine returns correct Ukrainian forms", () => {
  const expected = new Map<number, string>([
    [0, "0 обіцянок дотримано поспіль"],
    [1, "1 обіцянку дотримано"],
    [2, "2 обіцянки дотримано поспіль"],
    [3, "3 обіцянки дотримано поспіль"],
    [4, "4 обіцянки дотримано поспіль"],
    [5, "5 обіцянок дотримано поспіль"],
    [11, "11 обіцянок дотримано поспіль"],
    [12, "12 обіцянок дотримано поспіль"],
    [14, "14 обіцянок дотримано поспіль"],
    [15, "15 обіцянок дотримано поспіль"],
    [21, "21 обіцянку дотримано поспіль"],
    [22, "22 обіцянки дотримано поспіль"],
    [25, "25 обіцянок дотримано поспіль"],
    [101, "101 обіцянку дотримано поспіль"],
    [111, "111 обіцянок дотримано поспіль"],
  ]);

  for (const count of cases) {
    assert.equal(formatStreakLine(count, "uk"), expected.get(count));
  }
});

test("formatStreakLine returns correct English forms", () => {
  const expected = new Map<number, string>([
    [0, "0 promises kept in a row"],
    [1, "1 promise kept"],
    [2, "2 promises kept in a row"],
    [3, "3 promises kept in a row"],
    [4, "4 promises kept in a row"],
    [5, "5 promises kept in a row"],
    [11, "11 promises kept in a row"],
    [12, "12 promises kept in a row"],
    [14, "14 promises kept in a row"],
    [15, "15 promises kept in a row"],
    [21, "21 promises kept in a row"],
    [22, "22 promises kept in a row"],
    [25, "25 promises kept in a row"],
    [101, "101 promises kept in a row"],
    [111, "111 promises kept in a row"],
  ]);

  for (const count of cases) {
    assert.equal(formatStreakLine(count, "en"), expected.get(count));
  }
});
