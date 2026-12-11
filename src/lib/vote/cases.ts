import data from "./cases.json";

// The disputes we put up for voting (/vote, the home card): made up for the reels, never real users'
// disputes, so the page never calls them stories from life. Copied from reels/src/verdicts.json, with
// Dreddi's verdict as the reels show it. Newest first: a reel that ends on «dreddi.com/vote» leads to its own
// dispute on top.

export type VoteSide = "A" | "B" | "both";
export type VoteCase = (typeof data)[number];

export const VOTE_CASES: VoteCase[] = data;

// Under this many votes the split says little («100% for Tom» from one vote): only Dreddi's verdict shows.
export const MIN_VOTES_SHOWN = 3;

export const casesFor = (lang: "uk" | "en") => VOTE_CASES.filter((item) => item.lang === lang);
export const findCase = (id: string) => VOTE_CASES.find((item) => item.id === id) ?? null;
// The same dispute in both languages («dishes», «dishes-uk») is one vote: sides and verdict match, so the
// votes add up and a browser votes once whichever language it opens.
export const voteKey = (id: string) => id.replace(/-uk$/, "");
export const isVoteSide = (value: unknown): value is VoteSide => value === "A" || value === "B" || value === "both";
