import assert from "node:assert/strict";
import test from "node:test";

import { alternatesFor, sitemapEntries, votePair } from "../src/lib/seo";
import { VOTE_CASES } from "../src/lib/vote/cases";

test("a page names itself and its other language", () => {
  assert.deepEqual(alternatesFor("/why", "uk"), { canonical: "/ua/why", languages: { en: "/en/why", uk: "/ua/why", "x-default": "/en/why" } });
  assert.equal(alternatesFor("/", "en").canonical, "/en");
});

test("a dispute opened in the other language points to its own id there", () => {
  assert.deepEqual(votePair("dishes-uk"), { en: "/vote/dishes", uk: "/vote/dishes-uk" });
  assert.equal(alternatesFor(votePair("dishes-uk")!, "en").canonical, "/en/vote/dishes");
  assert.equal(votePair("no-such-dispute"), null);
});

test("the sitemap has every dispute once and no private pages", () => {
  const urls = sitemapEntries().map((entry) => entry.url);
  assert.equal(new Set(urls).size, urls.length);
  for (const item of VOTE_CASES) assert.ok(urls.some((url) => url.endsWith(`/vote/${item.id}`)), item.id);
  assert.ok(!urls.some((url) => /admin|login|invite|join|notifications|account/.test(url)));
});
