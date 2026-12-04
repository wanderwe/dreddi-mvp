import test from "node:test";
import assert from "node:assert/strict";
import { stashForSignIn, takeSignInStash } from "../src/lib/signInStash";

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  },
});

test("signInStash: the draft comes back once", () => {
  stashForSignIn("new-promise", '{"title":"Run a marathon"}');
  assert.equal(takeSignInStash("new-promise"), '{"title":"Run a marathon"}');
  assert.equal(takeSignInStash("new-promise"), null);
});

test("signInStash: a draft older than a day is dropped", () => {
  stashForSignIn("new-promise", "old");
  assert.equal(takeSignInStash("new-promise", Date.now() + 25 * 60 * 60 * 1000), null);
});

test("signInStash: nothing to keep, nothing stored", () => {
  stashForSignIn("new-promise", null);
  assert.equal(takeSignInStash("new-promise"), null);
});
