import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/seo";

// Closed: what nobody should find in a search. Invites and disputes stay open here: they say «noindex»
// themselves, and messengers must reach them for link previews (/api/og draws the pictures).
export default function robots(): MetadataRoute.Robots {
  const own = ["admin", "account", "auth", "notifications", "watching"].flatMap((page) => [`/en/${page}`, `/ua/${page}`]);
  return { rules: { userAgent: "*", allow: ["/", "/api/og/"], disallow: ["/api/", ...own] }, sitemap: `${SITE_ORIGIN}/sitemap.xml` };
}
