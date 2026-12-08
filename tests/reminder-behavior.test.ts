import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getNotificationCopy } from "../src/lib/notifications/copy";
import { authorizeCron } from "../src/app/api/notifications/cron/route";
import {
  DAY,
  HOUR,
  planDeadlineReminders,
  type DeadlineReminderPromise,
} from "../src/lib/notifications/deadlineReminders";

describe("manual reminder copy", () => {
  it("does not mention deadline for no-deadline promises", () => {
    const copy = getNotificationCopy({ locale: "uk", type: "reminder_manual" });
    assert.equal(copy.title, "Нагадування");
    assert.equal(copy.body.includes("дедлайн"), false);
  });
});

const DUE = new Date("2026-12-20T16:00:00Z");
const at = (offset: number) => new Date(DUE.getTime() + offset);

// «I promise» to someone on Dreddi who accepted: creator keeps it, B confirms.
const twoSided = (overrides: Partial<DeadlineReminderPromise> = {}): DeadlineReminderPromise => ({
  id: "p1",
  title: "Close the deal",
  status: "active",
  due_at: DUE.toISOString(),
  created_at: new Date(DUE.getTime() - 30 * DAY).toISOString(),
  creator_id: "A",
  promisor_id: "A",
  promisee_id: "B",
  counterparty_id: "B",
  invite_status: "accepted",
  accepted_at: "2026-11-01T00:00:00Z",
  counterparty_accepted_at: "2026-11-01T00:00:00Z",
  ...overrides,
});

const types = (promise: DeadlineReminderPromise, now: Date) =>
  planDeadlineReminders(promise, now).map((r) => `${r.userId}:${r.type}`);

describe("deadline reminders schedule", () => {
  it("reminds a week ahead only for promises longer than two weeks", () => {
    assert.deepEqual(types(twoSided(), at(-6 * DAY)), ["A:reminder_due_week"]);
    const short = twoSided({ created_at: new Date(DUE.getTime() - 10 * DAY).toISOString() });
    assert.deepEqual(types(short, at(-6 * DAY)), []);
  });

  it("reminds halfway through a promise longer than a month, once its window comes", () => {
    // Created 90 days before the deadline: halfway is 45 days before it.
    const long = twoSided({ created_at: new Date(DUE.getTime() - 90 * DAY).toISOString() });
    assert.deepEqual(types(long, at(-46 * DAY)), []);
    assert.deepEqual(types(long, at(-44 * DAY)), ["A:reminder_halfway"]);
    assert.deepEqual(types(long, at(-40 * DAY)), []);
    // 30 days or shorter: only the week and the day.
    assert.deepEqual(types(twoSided(), at(-15 * DAY)), []);
  });

  it("reminds a day ahead, or 2 hours ahead when made less than a day before", () => {
    assert.deepEqual(types(twoSided(), at(-20 * HOUR)), ["A:reminder_due_24h"]);
    const lastMinute = twoSided({ created_at: new Date(DUE.getTime() - 10 * HOUR).toISOString() });
    assert.deepEqual(types(lastMinute, at(-5 * HOUR)), []);
    assert.deepEqual(types(lastMinute, at(-1 * HOUR)), ["A:reminder_due_24h"]);
  });

  it("after the deadline: the keeper at 0, 3 and 7 days, the other side asked once, then silence", () => {
    assert.deepEqual(types(twoSided(), at(1 * HOUR)), ["A:deadline_passed", "B:outcome_check"]);
    assert.deepEqual(types(twoSided(), at(4 * DAY)), ["A:deadline_passed_3d", "B:outcome_check"]);
    assert.deepEqual(types(twoSided(), at(7 * DAY + HOUR)), ["A:deadline_passed_7d", "B:outcome_check"]);
    assert.deepEqual(types(twoSided(), at(9 * DAY)), []);
  });

  it("gives each step its own key, tied to the deadline", () => {
    const [first] = planDeadlineReminders(twoSided(), at(HOUR));
    const [again] = planDeadlineReminders(twoSided(), at(2 * DAY));
    assert.equal(first.dedupeKey, again.dedupeKey);
    const moved = twoSided({ due_at: new Date(DUE.getTime() + DAY).toISOString() });
    const [afterMove] = planDeadlineReminders(moved, at(DAY + HOUR));
    assert.notEqual(first.dedupeKey, afterMove.dedupeKey);
  });

  it("a promise to oneself has no one to ask", () => {
    const solo = twoSided({ promisee_id: null, counterparty_id: null, counterparty_accepted_at: null });
    assert.deepEqual(types(solo, at(HOUR)), ["A:deadline_passed"]);
  });

  it("does not ask while a counter-condition is unmet", () => {
    const pending = twoSided({ condition_text: "Pay first", condition_met_at: null });
    assert.deepEqual(types(pending, at(HOUR)), ["A:deadline_passed"]);
  });

  it("promised to me by someone not on Dreddi: no keeper to remind, the author is asked", () => {
    const watched = twoSided({
      promisor_id: null,
      promisee_id: "A",
      counterparty_id: null,
      counterparty_accepted_at: null,
      activated_without_counterparty: true,
    });
    assert.deepEqual(types(watched, at(HOUR)), ["A:outcome_check"]);
  });

  it("not accepted yet: only the author, a day before", () => {
    const waiting = twoSided({
      invite_status: "awaiting_acceptance",
      accepted_at: null,
      counterparty_accepted_at: null,
      counterparty_id: null,
      promisee_id: null,
    });
    assert.deepEqual(types(waiting, at(-20 * HOUR)), ["A:not_accepted_reminder"]);
    assert.deepEqual(types(waiting, at(HOUR)), []);
  });

  it("closed promises get nothing", () => {
    assert.deepEqual(types(twoSided({ status: "completed_by_promisor" }), at(HOUR)), []);
  });
});

describe("deadline reminder copy", () => {
  it("names the promise as typed, «deal» included", () => {
    const copy = getNotificationCopy({ locale: "en", type: "deadline_passed", params: { title: "Close the deal" } });
    assert.equal(copy.body, "The deadline for “Close the deal” has passed. If you've kept it, mark it done.");
    const uk = getNotificationCopy({ locale: "uk", type: "reminder_due_week", params: { title: "Скинути 10 кг" } });
    assert.equal(uk.body, "Обіцянка «Скинути 10 кг» має бути виконана за тиждень");
  });
});

describe("cron auth", () => {
  it("returns 401 when bearer token is missing", () => {
    process.env.CRON_SECRET = "secret";
    const req = new Request("https://www.dreddi.com/api/notifications/cron");
    const response = authorizeCron(req);
    assert.equal(response?.status, 401);
  });
});
