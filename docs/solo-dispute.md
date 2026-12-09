# «Тільки я»: a dispute written by one person

Since 2026-12-07. The third tab of «Хто правий?» (`/decide/new?format=solo`): one person writes both
positions and gets the verdict at once, with no link to send and nobody to wait for.

**Why:** people from the reels open the dispute form and leave; a dispute needs an opponent right now.
On 2026-12-04 «one person writes both sides» was rejected as plain «ask an AI»; on 2026-12-06 it came
back as an extra path, not a replacement, made honest by the label and the «Disagree?» loop below.

## What the person sees

- Above the tabs «Кого вислухає Дредді» / «Who will Dreddi hear from», tabs «Обох · Лише мене · Весь чат» /
  «Both of us · Just me · Group chat» (2026-12-08). Like «Хто кому обіцяє» on the promise form, each tab
  answers the caption. Tried and dropped: «Хто сперечається» (nobody argues alone), «Хто бере участь»
  (with «Тільки я» it read as if there were no other side), «Хто пише позиції» / «Хто пише Дредді»
  (the author always writes the question); «Сам» was masculine, «За обох» sounded like «Удвох», «The
  whole chat» wrapped on a phone. No subtitle under «Хто
  правий?»: each tab explains itself by its form.
- Two bubbles, each with a name field. Mine starts as the profile name (signed in) or a random nickname
  (guest); the dice gives another nickname, the person icon brings the profile name back, and an
  emptied field becomes a random nickname. The opponent's starts empty («Ім'я опонента», with its own
  dice) and becomes «Опонент» / «Opponent» if left so. No «how to show you» step in this tab. The same
  name field is used in «Удвох», for both sides, and in «Весь чат» for whoever takes a side (a name already
  taken in that chat gives way to a random nickname) (since 2026-12-07; before, a guest got a random nickname
  it could only reroll, and a signed-in side always went by the profile name).
- No stake: nobody would owe it.
- «Розсудити» / «Decide». The verdict comes in about 20 seconds.
- The verdict carries «Зі слів однієї сторони» / «Based on one side's account» right under «Вердикт
  Дредді», on the dispute page and on the public card. No reply round after it.
- The public card's main button is «Не згоден?» / «Disagree?» (shortened 2026-12-08): a new
  «Удвох» dispute with the same question (`/decide/new?q=…`), so the other person challenges for real.

## Rules

- The verdict's language follows the text, not the page (since 2026-12-08, for every quick and chat
  dispute): more Cyrillic letters than Latin gives Ukrainian, `textLang` in
  `src/lib/quickDisputes/state.ts`. The page around it stays in the site's language.
- Counts as one dispute in the allowance, like any other; a guest past the free one signs in.
- The judge is told side A wrote both positions and says so in one sentence of the nuance.
- Side B belongs to nobody: no account, and the hash of a secret nobody holds, so nobody can act as
  them.
- The public card shows names as typed (each side chose its own), not a nickname in place of a
  signed-in side's profile name. Disputes created before 2026-12-07 21:30 UTC still hide it
  (`TYPED_NAMES_SINCE`), since those took the profile name without asking. Names are up to 24
  characters (`LIMITS.name`, the longest random nickname is 24).

## Code

- `quick_disputes.one_sided` (migration `20261207140000_quick_disputes_one_sided.sql`).
- `createDispute` in `src/lib/quickDisputes/server.ts` (`solo`, `opponentName`, `opponentPosition`):
  both parties at once, status `rebuttals`; `decide` sets `verdict_reviewed_at` so there is no reply
  round.
- `buildQuickVerdictUser` (`oneSided`), `VerdictCard` (`oneSided`), `ShareVerdict` (`oneSided`).
- Form: `src/app/decide/new/page.tsx`.

Verified 2026-12-07 on a real dispute (pineapple on pizza): verdict «Обидва частково праві», label,
nuance and the «Disagree?» link as described.
