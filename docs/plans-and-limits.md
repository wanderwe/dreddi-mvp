# Plans and limits

What a person may do on Dreddi for free, what a bigger plan gives, and where it lives in the code.
Decided 2026-11-27/28. There is no payment yet: bigger plans are asked for and set by hand.

## Principles

- **Promises are never limited**, on any plan. Every promise brings a second person to Dreddi.
- **Disputes are limited**, because each one costs a model verdict (web search included, up to
  ~$0.05 for a dispute that needs searching; most cost far less).
- **No "unlimited" for sale.** Paid plans have a number, so the worst-case cost is known.
- **Joining someone else's dispute is free** for anyone with an account.

## Plans

| Plan  | Disputes created a month | Worst-case model cost | Price (phase 2, guide) |
|-------|--------------------------|-----------------------|------------------------|
| Free  | 5                        | ~$0.25                | free                   |
| Plus  | 30                       | ~$1.50                | ~99 UAH                |
| Pro   | 150                      | ~$7.50                | ~299 UAH               |
| Admin | no monthly limit         | owner only            | not sold               |

- A month starts on the 1st (UTC).
- Counted: disputes for two the person created (side A) and chat disputes they created, by account,
  so disputes made as a guest and adopted on sign-in count too.
- Not counted: joining as the opponent, taking a side or writing an argument in a chat dispute,
  disputes started from the Telegram bot.
- The daily anti-abuse limits apply to every plan, Admin included: 10 disputes a day of each kind
  per person, 30 per IP, 300 verdicts a day for the whole service, and the daily AI budget
  (`AI_DAILY_BUDGET_USD`).

## Guests

A guest (no account) takes part in **one** dispute without signing in: creates a dispute for two,
joins one as the opponent, or creates a chat dispute. For the next one they must sign in; what they
typed is kept through sign-in. Voting in a chat dispute is never limited.

The guest is recognised by the browser token cookie, so another browser starts over. Accepted: the
limit is soft, and the account is where the real limit lives.

## What people see

- Guest after their one dispute: «Щоб створити ще спір, увійдіть» / «Щоб приєднатися до спору,
  увійдіть», with a sign-in button instead of the anonymous option.
- Account with 2 or fewer disputes left: «Цього місяця лишилось 2 спори з 5» under the send button.
- Account with none left: the send button is disabled, and under it «Ви вже створили 5 спорів цього
  місяця. Нові можна буде створити з 1 грудня.» with the button «Хочу більше спорів». A click saves
  a request (`plan_requests`) and shows «Заявку прийнято. Напишемо, щойно можна буде отримати
  більше спорів.» Plan names are not shown to people until plans are for sale.

Texts are the first version, to be adjusted after testing.

## Switches and admin tasks

- Limits are on by default. `PLAN_LIMITS_ENABLED=false` in Vercel turns every plan limit off without
  a deploy (the daily anti-abuse limits stay).
- Set a plan by hand: `update profiles set plan = 'plus' where id = '…';`
- Requests for more: `select r.created_at, p.handle, p.display_name from plan_requests r join profiles p on p.id = r.user_id order by r.created_at desc;`
  (the email is in `auth.users`).

## Code

- `src/lib/billing/plans.ts` — plans, numbers, the flag (no database access; shared with the client).
- `src/lib/billing/server.ts` — plan of a person, disputes this month, guest check,
  `checkDisputeAllowance` (called when a dispute is created or joined), plan requests.
- `src/app/api/decide/allowance` and `src/app/api/decide/plan-request` — what the pages ask.
- `src/app/decide/shared.tsx` — `useAllowance`, `AllowanceNote`, `SignInPrompt`.
- Migrations: `20261127090000_profiles_plan.sql`, `20261128090000_plan_tiers_and_requests.sql`.

## Next phases

1. **Now:** watch how many people hit the limit and ask for more (`plan_requests`).
2. **Payment (phase 2)**, once tens of people a month ask for more: a sole proprietor (ФОП) and
   acquiring (Monobank, WayForPay or LiqPay), Plus and Pro for sale.
3. **Telegram communities (phase 3)**, once there are live groups beyond the owner's: a plan paid
   by the group admin.
