// Where a person first came from (utm_source / utm_campaign in a link, e.g. dreddi.com/?utm_source=tiktok).
// The proxy keeps the first one in a cookie for 90 days; it is saved on the profile when the account is made.
// Shared by the proxy (server) and ensureProfile (browser).

export const SIGNUP_SOURCE_COOKIE = "dreddi_src";
export const SIGNUP_SOURCE_MAX_AGE = 60 * 60 * 24 * 90;

export type SignupSource = { source: string; campaign: string | null };

// Same rule as the check on profiles.signup_source / signup_campaign.
const clean = (value: string | null | undefined, max: number) => {
  const v = (value ?? "").trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, max);
  return v || null;
};

export const sourceFromParams = (params: URLSearchParams): SignupSource | null => {
  const source = clean(params.get("utm_source"), 40);
  return source ? { source, campaign: clean(params.get("utm_campaign"), 60) } : null;
};

export const encodeSignupSource = ({ source, campaign }: SignupSource) => (campaign ? `${source}|${campaign}` : source);

export const decodeSignupSource = (value: string | null | undefined): SignupSource | null => {
  if (!value) return null;
  const [rawSource, rawCampaign] = decodeURIComponent(value).split("|");
  const source = clean(rawSource, 40);
  return source ? { source, campaign: clean(rawCampaign, 60) } : null;
};

export const readSignupSourceCookie = (): SignupSource | null => {
  if (typeof document === "undefined") return null;
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${SIGNUP_SOURCE_COOKIE}=`));
  return decodeSignupSource(match?.slice(SIGNUP_SOURCE_COOKIE.length + 1));
};
