"use client";

import type { EventName } from "./names";
import { readSignupSourceCookie } from "@/lib/signupSource";
import { visitRef } from "./visitSource";

const VISITOR_KEY = "dreddi_vid";
const NO_TRACK_KEY = "dreddi_no_track";
const VISIT_DAY_KEY = "dreddi_visit_day";

// Our own visits are not counted: a local dev server writes to the same database, and an admin's
// browser stays marked after sign-out, so testing the guest flow there is not counted either.
function trackingOff() {
  try {
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return true;
    return window.localStorage.getItem(NO_TRACK_KEY) === "1";
  } catch {
    return false;
  }
}

// Called once a signed-in person turns out to be an admin (admin_users lets a person read only
// their own row, so anyone else gets nothing back).
export function markAdminBrowser() {
  try {
    window.localStorage.setItem(NO_TRACK_KEY, "1");
  } catch {
    // Nothing to do.
  }
}

// A random id kept in this browser so that one person opening a card five times counts once.
export function visitorId() {
  try {
    let id = window.localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

// Fire and forget: a lost event never gets in the way of the page.
export function track(name: EventName, ref: string) {
  if (trackingOff()) return;
  try {
    const body = JSON.stringify({ name, ref, visitor: visitorId() });
    if (typeof navigator.sendBeacon === "function") {
      navigator.sendBeacon("/api/events", new Blob([body], { type: "application/json" }));
      return;
    }
    void fetch("/api/events", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(
      () => undefined
    );
  } catch {
    // Nothing to do.
  }
}

// The day's first page in this browser. Without storage nothing is logged: every page would count as a visit.
export function trackVisit() {
  try {
    const today = new Date().toLocaleDateString("en-CA");
    if (window.localStorage.getItem(VISIT_DAY_KEY) === today) return;
    window.localStorage.setItem(VISIT_DAY_KEY, today);
    track("visit", visitRef(window.location.href, document.referrer));
  } catch {
    // Nothing to do.
  }
}

// The ref of a funnel event: who it is, so the owner's own visits and the networks can be told apart.
// A signed-in person is «signed_in»; a guest is the network they first came from (utm_source), or «direct».
export function funnelRef(signedIn: boolean) {
  if (signedIn) return "signed_in";
  const source = readSignupSourceCookie()?.source.replace(/\./g, "_");
  return source || "direct";
}
