"use client";

import { Analytics } from "@vercel/analytics/next";
import { analyticsUrl } from "@/lib/analyticsUrl";

// Vercel Web Analytics: visits, pages, referrers, countries. No cookies. Addresses go through
// analyticsUrl first, so tokens and private ids stay on the site.
export function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: analyticsUrl(event.url) })} />;
}
