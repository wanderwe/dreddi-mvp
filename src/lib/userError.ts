// What a person sees when something fails: never the raw text from Supabase or our API, which is
// English, technical and ends with a period. The raw one goes to the console for us; the person gets
// the fallback in the site's language.
export function userError(raw: unknown, fallback: string): string {
  if (raw) console.error("[dreddi]", raw);
  return fallback;
}
