import test from "node:test";
import assert from "node:assert/strict";
import { decodeSignupSource, encodeSignupSource, sourceFromParams } from "../src/lib/signupSource";

test("signup source: utm_source and utm_campaign, cleaned", () => {
  assert.deepEqual(sourceFromParams(new URLSearchParams("utm_source=TikTok&utm_campaign=hot-dog")), { source: "tiktok", campaign: "hot-dog" });
  assert.deepEqual(sourceFromParams(new URLSearchParams("utm_source=ig")), { source: "ig", campaign: null });
  assert.deepEqual(sourceFromParams(new URLSearchParams("utm_source=<script>&utm_campaign=a b")), { source: "script", campaign: "ab" });
  assert.equal(sourceFromParams(new URLSearchParams("utm_source=%20")), null);
  assert.equal(sourceFromParams(new URLSearchParams("ref=x")), null);
});

test("signup source: survives the cookie", () => {
  const s = { source: "tiktok", campaign: "hot-dog" };
  assert.deepEqual(decodeSignupSource(encodeSignupSource(s)), s);
  assert.deepEqual(decodeSignupSource("tiktok"), { source: "tiktok", campaign: null });
  assert.deepEqual(decodeSignupSource("tiktok%7Chot-dog"), s);
  assert.equal(decodeSignupSource(""), null);
});
