# Dreddi reels

Vertical videos (1080x1920, 29 s, sound effects only) of Dreddi verdicts and promises for TikTok, Instagram Reels and YouTube Shorts.
A separate Remotion project: not part of the site build, excluded in the root `tsconfig.json` and `eslint.config.mjs`.

1. Add or edit invented disputes in `disputes.ts`. Never real users' disputes.
2. `npm run verdicts` asks the real judge (needs `../.env.local`, a few cents per dispute) and saves `src/verdicts.json`.
   `npm run verdicts -- hot-dog` redoes one.
Promises to oneself (`SelfPromise.tsx`) come from `src/promises.ts`, written by hand: no judge call. Dreddi takes people at their word there, so a reel never shows him demanding proof.
Promises to a friend (`FriendPromise.tsx`) are in the same file: the friend accepts the invite, marks it done, and the other side confirms, so the reel says «Confirmed», not «Checked by Dreddi».

3. `npm run studio` to preview, `npm run render` to make `out/<id>.mp4` (or `npm run render -- hot-dog`).

Sound effects (whoosh, clock ticks, gavel, chime) are made from scratch by `node sfx.mjs` into `public/sfx/`. Add music in the app when posting. Keep text clear of the top 220px, the bottom 300px and the right 140px, where the apps draw the profile name, music and buttons. No logo in the corner: it sat under the profile name.
Remotion is free for individuals and companies of up to 3 people.
