"use client";

import { useEffect } from "react";
import { trackVisit } from "@/lib/events/client";

// One «visit» event a day per browser, with where the person came from (src/lib/events/visitSource.ts).
export function VisitLog() {
  useEffect(() => trackVisit(), []);
  return null;
}
