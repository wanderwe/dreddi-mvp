"use client";

import type { EventName } from "./names";
import { readSignupSourceCookie } from "@/lib/signupSource";

const VISITOR_KEY = "dreddi_vid";

// A random id kept in this browser so that one person opening a card five times counts once.
function visitorId() {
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

// The ref of a funnel event: who it is, so the owner's own visits and the networks can be told apart.
// A signed-in person is «signed_in»; a guest is the network they first came from (utm_source), or «direct».
export function funnelRef(signedIn: boolean) {
  if (signedIn) return "signed_in";
  const source = readSignupSourceCookie()?.source.replace(/\./g, "_");
  return source || "direct";
}
