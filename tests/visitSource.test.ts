import test from "node:test";
import assert from "node:assert/strict";
import { visitRef } from "../src/lib/events/visitSource";

const site = "https://www.dreddi.com";

test("visit: the link's tag, else the site before, else direct", () => {
  assert.equal(visitRef(`${site}/ua?utm_source=youtube`, ""), "home-youtube");
  assert.equal(visitRef(`${site}/en`, "https://m.facebook.com/"), "home-facebook");
  assert.equal(visitRef(`${site}/ua/vote/dishes`, "https://l.threads.com/?u=x"), "vote-threads");
  assert.equal(visitRef(`${site}/ua`, "android-app://org.telegram.messenger/"), "home-telegram");
  assert.equal(visitRef(`${site}/ua`, "https://www.some-blog.com/post"), "home-some_blog_com");
  assert.equal(visitRef(`${site}/ua/pricing`, ""), "pricing-direct");
  assert.equal(visitRef(`${site}/ua`, "https://dreddi.com/ua/why"), "home-direct");
});

test("visit: a tag opened on another network names both", () => {
  assert.equal(visitRef(`${site}/en?utm_source=instagram`, "https://m.facebook.com/"), "home-instagram_via_facebook");
  assert.equal(visitRef(`${site}/en?utm_source=ig`, "https://l.instagram.com/"), "home-instagram");
  assert.equal(visitRef(`${site}/ua?utm_source=threads_personal`, "https://l.threads.com/"), "home-threads_personal");
});

test("visit: no private ids, and always a ref the server accepts", () => {
  const ref = visitRef(`${site}/ua/p/invite/secret-token?utm_source=${"a".repeat(80)}`, "https://m.facebook.com/");
  assert.ok(!ref.includes("secret"));
  assert.match(ref, /^[A-Za-z0-9_-]{1,64}$/);
});
