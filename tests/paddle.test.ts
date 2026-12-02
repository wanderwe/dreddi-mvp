import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { firstPaidStart, planForSubscription } from "../src/lib/billing/paddle";
import { verifyPaddleSignature } from "../src/lib/billing/paddleSignature";

const secret = "pdl_ntfset_test_secret";
const body = '{"event_type":"subscription.created"}';
const sign = (ts: number, raw = body, key = secret) =>
  `ts=${ts};h1=${createHmac("sha256", key).update(`${ts}:${raw}`).digest("hex")}`;

test("paddle: a signature made with our secret over this body passes", () => {
  const now = 1_800_000_000_000;
  const ts = now / 1000;
  assert.equal(verifyPaddleSignature(body, sign(ts), secret, now), true);
});

test("paddle: a changed body, another secret, an old timestamp or no header fail", () => {
  const now = 1_800_000_000_000;
  const ts = now / 1000;
  assert.equal(verifyPaddleSignature(body + " ", sign(ts), secret, now), false);
  assert.equal(verifyPaddleSignature(body, sign(ts, body, "other"), secret, now), false);
  assert.equal(verifyPaddleSignature(body, sign(ts - 600), secret, now), false);
  assert.equal(verifyPaddleSignature(body, null, secret, now), false);
  assert.equal(verifyPaddleSignature(body, "garbage", secret, now), false);
});

test("paddle: a paid subscription gives its plan, an ended one gives free", () => {
  process.env.NEXT_PUBLIC_PADDLE_PRICE_PLUS = "pri_plus";
  process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO = "pri_pro";
  assert.equal(planForSubscription("active", "pri_plus"), "plus");
  assert.equal(planForSubscription("past_due", "pri_pro"), "pro");
  assert.equal(planForSubscription("canceled", "pri_pro"), "free");
  assert.equal(planForSubscription("paused", "pri_plus"), "free");
  assert.equal(planForSubscription("active", "pri_unknown"), "free");
});

test("paddle: only the first subscription's start counts, a new one after cancelling keeps it", () => {
  assert.equal(firstPaidStart(null, "2026-12-20T10:00:00Z"), "2026-12-20T10:00:00Z");
  // Cancelled, used the free 3 in January, subscribed again on the 15th: still December's date,
  // so January counts from the 1st and the free 3 are part of the 10.
  assert.equal(firstPaidStart("2026-12-20T10:00:00Z", "2027-01-15T10:00:00Z"), "2026-12-20T10:00:00Z");
  assert.equal(firstPaidStart(undefined, undefined), null);
});
