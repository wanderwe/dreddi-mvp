import { COURT_CASES, isAnnounced } from "./cases";
import type { Locale } from "@/lib/i18n/locales";

// What this browser has already seen in the courtroom, so that /vote does not send people back in a circle.
type Seen = "seen" | "ruled";
const keyOf = (caseId: string, what: Seen) => `dreddi_court_${what}_${caseId}`;

// True the first time only. Without storage never: every visit would count as a new one.
export function markCourt(caseId: string, what: Seen) {
  try {
    if (window.localStorage.getItem(keyOf(caseId, what))) return false;
    window.localStorage.setItem(keyOf(caseId, what), "1");
    return true;
  } catch {
    return false;
  }
}

// What to invite to: the jury while the case is open, then the verdict; null when this browser has been there.
export function courtInvite(lang: Locale): "jury" | "verdict" | null {
  const announced = isAnnounced();
  try {
    if (window.localStorage.getItem(keyOf(COURT_CASES[lang].id, announced ? "ruled" : "seen"))) return null;
  } catch {
    // Without storage it is unknown: invite.
  }
  return announced ? "verdict" : "jury";
}
