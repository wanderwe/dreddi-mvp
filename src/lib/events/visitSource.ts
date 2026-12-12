import { sourceFromParams } from "../signupSource";

// The ref of a «visit» event: «<page>-<who>», e.g. «home-instagram». No ids: the page is only the first
// part of the address. Who: utm_source of this link, else the site the person came from, else «direct».
// «instagram_via_facebook»: the link is tagged instagram but was opened on Facebook (a cross-post).

const NETWORKS: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"],
  [/(^|\.)threads\.(com|net)$/, "threads"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$|^com\.linkedin\.android$/, "linkedin"],
  [/^(t\.co|(.+\.)?(x|twitter)\.com)$/, "x"],
  [/^((.+\.)?(t\.me|telegram\.org)|org\.telegram\.messenger)$/, "telegram"],
  [/^(www\.)?google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$/, "google"],
];

const token = (value: string) => value.toLowerCase().replace(/[^a-z0-9_]/g, "_");

// The site before ours, or null: opened directly, or from a page of ours (including www and the apex).
function referrerSource(referrer: string, ownHost: string) {
  let host: string;
  try {
    host = new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
  const bare = (value: string) => value.replace(/^www\./, "");
  if (!host || bare(host) === bare(ownHost.toLowerCase())) return null;
  return NETWORKS.find(([pattern]) => pattern.test(host))?.[1] ?? token(bare(host));
}

export function visitRef(href: string, referrer: string) {
  const url = new URL(href);
  const page = token(url.pathname.split("/").filter(Boolean)[1] ?? "home").slice(0, 12);
  const utm = sourceFromParams(url.searchParams)?.source;
  const tagged = utm ? (utm === "ig" ? "instagram" : token(utm)) : null;
  const from = referrerSource(referrer, url.hostname);
  const who = tagged && from && !tagged.startsWith(from) ? `${tagged}_via_${from}` : (tagged ?? from ?? "direct");
  return `${page}-${who}`.slice(0, 64);
}
