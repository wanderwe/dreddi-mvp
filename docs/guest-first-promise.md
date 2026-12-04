# Guest-first new promise

Since 2026-12-04. A person who is not signed in can open the new promise form, fill it in and is asked
to sign in only when they press «Створити обіцянку». After signing in they land on the same form with
everything they wrote and press «Створити обіцянку» once more.

**Why:** someone coming from an ad or a social post should start using the product before being asked
for an email. Before, `/promises/new` sent a guest straight to the login page.

## What a guest sees

- Homepage hero button «Зафіксувати обіцянку» / «Record a promise» goes to `/promises/new` (was `/login`).
- The form looks as for a signed-in person; the header shows «Увійти».
- «Створити обіцянку» goes to `/{locale}/login?next=/{locale}/promises/new` (the query string of the
  form, e.g. `?fromDispute=…`, `?fromPromise=…`, `?visibility=public` or UTM, is kept in `next`).
- After signing in the form comes back filled in. The promise is created only on the second press,
  by the signed-in person.
- Every other promise page still sends a guest to login: the list, a promise, groups, confirm.

## What is kept through sign-in

Everything in the form draft: type (I promise / promised to me / to myself, `executor` +
`noCounterparty`), title, details, counter-obligation (`conditionText`, the field reopens), deadline
with time, reputation stake (`isImportant`), public switch (`visibility`), selected group, selected
counterparty.

Not kept: a name typed in «Хто обіцяє / Кому» without picking a person. User search
(`/api/user-search`) needs a session, so a guest always gets «Не знайшли цього користувача».
Decided 2026-12-04 to leave this as is: a first-time visitor does not expect the other side to be on
Dreddi, and the info icon explains the invite link.

A public promise always means a public profile (since 2026-12-04). If the person who signs in has a
hidden profile and the draft says public, the switch stays on and its helper reads «Профіль зараз
прихований. Він стане публічним разом з обіцянкою.»; «Створити» opens the profile first
(`profiles.is_public_profile = true`), then creates the public promise. Before, such a promise was
silently saved as private.

For «Собі» the reputation stake switch is hidden and the promise is saved with `is_important = false`:
a promise to oneself earns no reputation (decided 2026-11-15).

## How the draft survives

Two copies:

1. `sessionStorage["dreddi:new-promise-draft"]`: the form autosaves here on every change (existing
   behaviour). Enough when sign-in happens in the same tab (email code, Google).
2. `localStorage["dreddi-sign-in-stash:new-promise"]`: written once when a guest presses «Створити».
   Needed for a magic link, which opens in a new tab where sessionStorage is empty. Kept 24 hours,
   taken back once.

On opening the form the stash is **always** taken (read and deleted), and sessionStorage wins if both
exist. Taking it always matters: otherwise, after a same-tab sign-in, the stash would stay for a day and
bring back an already created promise in another tab (bug found and fixed before release).

The same stash is used by the dispute forms (`useDraft` in `src/app/decide/shared.tsx`, key
`dreddi-sign-in-stash:dreddi-decide-draft:<key>`), so a dispute typed by a guest also survives a magic link.

## Code

- `src/lib/signInStash.ts`: `stashForSignIn(key, value)`, `takeSignInStash(key)`. Tests in
  `tests/signInStash.test.ts`.
- `src/app/promises/layout.tsx`: the client guard that sends guests to login skips
  `/promises/new` (`guestAllowed`).
- `src/app/promises/new/page.tsx`:
  - `ensureSession` returns without redirecting when there is no session;
  - draft restore reads sessionStorage, else the stash, and adds `noCounterparty` (before, «Собі» was lost);
  - `createPromise` without a session stashes the draft and pushes to login. This also replaced the
    old «Session expired. Please sign in again» error for a signed-in person whose session ended.
- `src/app/page.tsx`: hero button link.

## Verified before release (2026-12-04, local)

Types, 165 tests, production build. In the browser as a guest (127.0.0.1) and signed in (localhost):
homepage button, form opens for both, «Створити» leads to login with `next`, all fields restored after
same-tab return and after a simulated magic link (sessionStorage cleared), stash removed after use,
`/promises` still redirects a guest, `/decide/new` opens.

Not verified locally: a real sign-in followed by creating the promise (writes to the prod DB). Check once
on prod in incognito: homepage → «Зафіксувати обіцянку» → fill → «Створити» → sign in → «Створити».

## Related

- Profile links in YouTube and Instagram include «Make a promise» →
  `https://dreddi.com/promises/new?utm_source=youtube|instagram`; they only make sense with this flow.
- Pre-existing, not from this change: a hydration warning in the header (`AppHeader`, guest vs signed in).
