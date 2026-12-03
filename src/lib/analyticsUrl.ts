// What Vercel Web Analytics may see of a page address. Invite tokens and private ids are links that
// open a promise or a dispute, so they never leave the site: the segment becomes a placeholder.
// Only utm_* stays of the query (where people came from); other parameters can carry codes.

const PLACEHOLDERS: [RegExp, string][] = [
  [/\/(decide\/(?:c|join))\/[^/]+/, "/$1/:token"],
  [/\/(p\/invite)\/[^/]+/, "/$1/:token"],
  [/\/(promises\/groups)\/[^/]+/, "/$1/:id"],
  [/\/(promises|decide)\/(?!new$|new\/|c\/|join\/|groups\/)[^/]+/, "/$1/:id"],
  [/\/(embed\/agreements?|p\/agreements)\/[^/]+/, "/$1/:id"],
  [/\/(d)\/[^/]+/, "/$1/:slug"],
  [/\/(u)\/[^/]+/, "/$1/:handle"],
];

export const analyticsUrl = (raw: string) => {
  const url = new URL(raw);
  let path = url.pathname;
  for (const [pattern, replacement] of PLACEHOLDERS) path = path.replace(pattern, replacement);
  const utm = [...url.searchParams].filter(([key]) => key.startsWith("utm_"));
  const query = utm.length ? `?${new URLSearchParams(utm)}` : "";
  return `${url.origin}${path}${query}`;
};
