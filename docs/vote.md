# «Хто правий? Твоє слово» (since 2026-12-09)

The title: «Голосуй» sounded like a political call; plain «Хто правий?» was the dispute form's title too; «Тобі вирішувати» put the decision on the person, while
Dreddi decides and the person only has a say.

Stage 1 of `growth-plan-2026-12.md`: a first action that takes a second and needs no account.

## What the person sees
- `/vote`: a deck, one dispute at a time with the edges of the next ones behind it, dots for progress
  (filled once voted) and «1 / 3» with arrows. Swipe on a phone, the arrow keys on a computer. It opens on
  the first dispute this browser has not voted on.
- The two positions are the buttons: a tap on one is the vote; «Обидва» / «Both» sits under them. Names, not
  «правий/права»: a name does not tell the gender.
- After a vote: a bar of the split (from 5 votes, `MIN_VOTES_SHOWN`, both languages counted together; before that «Ти серед перших, голосів:
  N»), then «Ти думаєш, як Дредді» / «Дредді вирішив інакше» (not «Дредді з тобою згоден»: Dreddi is the measure, not the one agreeing), or «Тут Дредді не обрав сторону, вирішують
  голоси» when he picked no side, his short answer, «Повний вердикт →» and «Далі».
- «Збіг з Дредді: n з m» in the corner counts only disputes where Dreddi took a side (A, B or both).
- The last card: «Поки що це всі суперечки» and «Розсудити свою суперечку». It says nothing about what the person
  did (they may have skipped every card, and with hundreds of disputes skipping is normal); the score is already
  in the corner. Sharing the score was dropped:
  «1 з 3» says little. Next: «Спитати друга» on a card, a link to that dispute with its own preview image.
- `/vote/<id>`: the deck starting from that dispute if it is not voted yet, for links from reels.
- Home: «Твоє слово в чужих суперечках →» (was «Голосувати в інших суперечках», unclear next to «Мої суперечки») in the «Хто правий?» block. A tab in the home card was tried on
  2026-12-09 and dropped: it crowded the first screen.

## Data
- The disputes are in code, `src/lib/vote/cases.json`, copied from `reels/src/verdicts.json`. They are made
  up for the reels, so nothing on the page calls them real stories. Real users' disputes would need both
  sides' consent first (open question in the growth plan).
- Votes: table `case_votes` (migration `20261209120000_case_votes.sql`): one per browser per dispute (the
  `dreddi_vid` visitor id), at most 200 a day from one IP. A second vote from the same browser keeps the
  first. No AI is called.
- Events (migrations `20261209120000_case_votes.sql`, `20261209140000_vote_events.sql`): `vote_view` with who
  came as its ref (the network from `utm_source`, `direct` or `signed_in`, as in the forms), `vote_cast` and
  `vote_full` (full verdict opened) with the dispute id, `vote_cta` when «Розсудити свою суперечку» is tapped
  on the last card, `vote_seen` for each card shown and `vote_error` (HTTP status or `network`) for a vote not
  recorded (migration `20261209160000_vote_seen_error.sql`); `vote_view`'s ref is `home` from the home link.

## Adding a dispute
Add it to `reels/disputes.ts`, run `npm run verdicts -- <id>` in `reels/`, then copy it into
`src/lib/vote/cases.json` (same fields as the others). Each language shows only its own disputes; keep the
same disputes in the same order in both (since 2026-12-09), newest first.

## Not done: votes and accounts (put off 2026-12-09)
Votes belong to the browser (`dreddi_vid`), not the account. Signing in in the same browser keeps them; another
device or an in-app browser (Instagram, TikTok) starts the deck over, shows a zero score and lets the same person
vote again. Fix when people come back from several devices: a `user_id` column in `case_votes`, and on sign-in
move this browser's votes to the account (as `adoptBrowserDisputes` does for anonymous disputes), with one vote
per account per dispute. Not worth it while nearly everyone votes once, from a reel, without an account.
