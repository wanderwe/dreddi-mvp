import test from "node:test";
import assert from "node:assert/strict";
import { analyticsUrl } from "../src/lib/analyticsUrl";

const base = "https://www.dreddi.com";
const check = (path: string, expected: string) => assert.equal(analyticsUrl(base + path), base + expected);

test("analyticsUrl: tokens and private ids become placeholders", () => {
  check("/ua/decide/join/abc123", "/ua/decide/join/:token");
  check("/en/decide/c/tok_9", "/en/decide/c/:token");
  check("/ua/p/invite/xyz", "/ua/p/invite/:token");
  check("/ua/decide/794f0609-2a97-455d-96cb-af5426f8de62", "/ua/decide/:id");
  check("/ua/promises/42", "/ua/promises/:id");
  check("/ua/promises/groups/7", "/ua/promises/groups/:id");
  check("/ua/p/agreements/5", "/ua/p/agreements/:id");
  check("/embed/agreement/5", "/embed/agreement/:id");
  check("/ua/d/hot-dog", "/ua/d/:slug");
  check("/ua/u/spaceout.whitecity", "/ua/u/:handle");
});

test("analyticsUrl: ordinary pages stay as they are", () => {
  check("/ua/decide/new", "/ua/decide/new");
  check("/en/promises/new", "/en/promises/new");
  check("/ua/decide", "/ua/decide");
  check("/en/pricing", "/en/pricing");
});

test("analyticsUrl: only utm parameters are kept", () => {
  check("/en/decide/new?utm_source=tiktok&utm_campaign=hotdog", "/en/decide/new?utm_source=tiktok&utm_campaign=hotdog");
  check("/en/login?code=secret&next=%2Fua", "/en/login");
  check("/ua/decide/join/abc?utm_source=telegram&x=1", "/ua/decide/join/:token?utm_source=telegram");
});
