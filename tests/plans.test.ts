import test from "node:test";
import assert from "node:assert/strict";
import { casesOpenedBy, countFrom, disputesLeft, monthStart, parsePlan, planLimitsEnabled } from "../src/lib/billing/plans";

test("plans: free 3, plus 10, pro 30 disputes a month, admin no monthly limit", () => {
  assert.equal(disputesLeft("free", 0), 3);
  assert.equal(disputesLeft("free", 2), 1);
  assert.equal(disputesLeft("free", 7), 0);
  assert.equal(disputesLeft("plus", 9), 1);
  assert.equal(disputesLeft("pro", 30), 0);
  assert.equal(disputesLeft("admin", 1000), null);
});

test("plans: anything unknown is free", () => {
  assert.equal(parsePlan("pro"), "pro");
  assert.equal(parsePlan("admin"), "admin");
  assert.equal(parsePlan("toString"), "free");
  assert.equal(parsePlan("enterprise"), "free");
  assert.equal(parsePlan(null), "free");
});

test("plans: the month starts on the 1st, UTC", () => {
  assert.equal(monthStart(new Date("2026-11-27T15:00:00Z")).toISOString(), "2026-11-01T00:00:00.000Z");
  assert.equal(monthStart(new Date("2027-01-01T00:00:00Z")).toISOString(), "2027-01-01T00:00:00.000Z");
});

test("plans: in the month of purchase, disputes count from the purchase", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  assert.equal(countFrom(now, null).toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(countFrom(now, "2026-12-15T09:00:00Z").toISOString(), "2026-12-15T09:00:00.000Z");
  // Bought last month: from the 1st, like everyone.
  assert.equal(countFrom(now, "2026-11-15T09:00:00Z").toISOString(), "2026-12-01T00:00:00.000Z");
  // A date in the future (clock skew) never hides disputes already made.
  assert.equal(countFrom(now, "2026-12-25T00:00:00Z").toISOString(), "2026-12-01T00:00:00.000Z");
});

test("plans: limits are on unless the flag says false", () => {
  const before = process.env.PLAN_LIMITS_ENABLED;
  delete process.env.PLAN_LIMITS_ENABLED;
  assert.equal(planLimitsEnabled(), true);
  process.env.PLAN_LIMITS_ENABLED = "false";
  assert.equal(planLimitsEnabled(), false);
  if (before === undefined) delete process.env.PLAN_LIMITS_ENABLED;
  else process.env.PLAN_LIMITS_ENABLED = before;
});

test("plans: an arbitration case on a deal counts for whoever wrote to Dreddi first", () => {
  const from = new Date("2026-12-01T00:00:00Z");
  const deal = (id: string) => ({ id, counterparty_id: "other", activated_without_counterparty: false, activated_without_counterparty_at: null, invited_at: "2026-11-01T00:00:00Z" });
  // Waiting for the other side to accept: still a deal, so it counts.
  const pending = { id: "pending", counterparty_id: null, activated_without_counterparty: false, activated_without_counterparty_at: null, invited_at: "2026-11-01T00:00:00Z" };
  // A promise to oneself: Dreddi's check, free.
  const self = { id: "self", counterparty_id: null, activated_without_counterparty: true, activated_without_counterparty_at: "2026-11-01T00:00:00Z", invited_at: "2026-11-01T00:00:00Z" };
  const messages = [
    { promise_id: "old", author_id: "me", created_at: "2026-11-20T10:00:00Z" },
    { promise_id: "mine", author_id: "me", created_at: "2026-12-02T10:00:00Z" },
    { promise_id: "theirs", author_id: "other", created_at: "2026-12-02T09:00:00Z" },
    { promise_id: "pending", author_id: "me", created_at: "2026-12-03T10:00:00Z" },
    { promise_id: "self", author_id: "me", created_at: "2026-12-03T11:00:00Z" },
    { promise_id: "old", author_id: "me", created_at: "2026-12-04T10:00:00Z" },
    { promise_id: "theirs", author_id: "me", created_at: "2026-12-04T10:00:00Z" },
  ];
  // mine and pending count; theirs (they opened it), self (free) and old (opened last month) do not.
  assert.equal(casesOpenedBy("me", from, messages, [deal("old"), deal("mine"), deal("theirs"), pending, self]), 2);
  assert.equal(casesOpenedBy("other", from, messages, [deal("theirs")]), 1);
});
