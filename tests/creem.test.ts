import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { creemApiBase, firstPaidStart, idOf, planForSubscription, subscriptionRow, verifyCreemSignature } from "../src/lib/billing/creem";

const secret = "whsec_test_secret";
const body = '{"eventType":"subscription.active"}';
const sign = (raw = body, key = secret) => createHmac("sha256", key).update(raw).digest("hex");

test("creem: a signature made with our secret over this body passes", () => {
  assert.equal(verifyCreemSignature(body, sign(), secret), true);
});

test("creem: a changed body, another secret, no secret or a bad header fail", () => {
  assert.equal(verifyCreemSignature(body + " ", sign(), secret), false);
  assert.equal(verifyCreemSignature(body, sign(body, "other"), secret), false);
  assert.equal(verifyCreemSignature(body, sign(), ""), false);
  assert.equal(verifyCreemSignature(body, null, secret), false);
  assert.equal(verifyCreemSignature(body, "garbage", secret), false);
  assert.equal(verifyCreemSignature(body, sign().slice(0, 10), secret), false);
});

test("creem: a test key goes to the test API, a live key to the live one", () => {
  assert.equal(creemApiBase("creem_test_abc"), "https://test-api.creem.io/v1");
  assert.equal(creemApiBase("creem_abc"), "https://api.creem.io/v1");
});

test("creem: a paid subscription gives its plan, an ended one gives free", () => {
  process.env.CREEM_PRODUCT_PLUS = "prod_plus";
  process.env.CREEM_PRODUCT_PRO = "prod_pro";
  assert.equal(planForSubscription("active", "prod_plus"), "plus");
  assert.equal(planForSubscription("past_due", "prod_pro"), "pro");
  // Cancelled for the end of the month: still paid until then.
  assert.equal(planForSubscription("scheduled_cancel", "prod_pro"), "pro");
  assert.equal(planForSubscription("canceled", "prod_pro"), "free");
  assert.equal(planForSubscription("unpaid", "prod_pro"), "free");
  assert.equal(planForSubscription("paused", "prod_plus"), "free");
  assert.equal(planForSubscription("active", "prod_unknown"), "free");
});

test("creem: expanded objects and bare ids both give the id", () => {
  assert.equal(idOf("cust_1"), "cust_1");
  assert.equal(idOf({ id: "cust_1", email: "a@b.c" }), "cust_1");
  assert.equal(idOf(null), null);
  assert.equal(idOf({}), null);
});

test("creem: a scheduled cancellation stores the end of the paid period", () => {
  const row = subscriptionRow({
    id: "sub_1",
    status: "scheduled_cancel",
    customer: { id: "cust_1" },
    product: { id: "prod_pro" },
    current_period_start_date: "2026-12-10T10:00:00Z",
    current_period_end_date: "2027-01-10T10:00:00Z",
  });
  assert.equal(row.customer_id, "cust_1");
  assert.equal(row.product_id, "prod_pro");
  assert.equal(row.scheduled_cancel_at, "2027-01-10T10:00:00Z");
  const active = subscriptionRow({ id: "sub_1", status: "active", customer: "cust_1", items: [{ product_id: "prod_plus" }] });
  assert.equal(active.product_id, "prod_plus");
  assert.equal(active.scheduled_cancel_at, null);
});

test("creem: only the first subscription's start counts", () => {
  assert.equal(firstPaidStart(null, "2026-12-20T10:00:00Z"), "2026-12-20T10:00:00Z");
  assert.equal(firstPaidStart("2026-12-20T10:00:00Z", "2027-01-15T10:00:00Z"), "2026-12-20T10:00:00Z");
  assert.equal(firstPaidStart(undefined, undefined), null);
});
