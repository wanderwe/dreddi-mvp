# Plans and limits

What a person may do on Dreddi for free, what a bigger plan gives, and where it lives in the code.
Decided 2026-11-27/28; numbers and prices changed 2026-11-30. Payment: Creem (Merchant of Record) since 2026-12-10, in place of Paddle, which rejected Dreddi. Until Creem approves the store, bigger plans are asked for and set by hand on production.

## Principles

- **Promises are never limited**, on any plan. Every promise brings a second person to Dreddi.
- **Disputes are limited**, because each one costs a model verdict (web search included, up to
  ~$0.05 for a dispute that needs searching; most cost far less).
- **No "unlimited" for sale.** Paid plans have a number, so the worst-case cost is known.
- **Joining someone else's dispute is free** for anyone with an account.

## Plans

| Plan  | Disputes created a month | Worst-case model cost | Price a month |
|-------|--------------------------|-----------------------|---------------|
| Free  | 3                        | ~$0.15                | free          |
| Plus  | 10                       | ~$0.50                | $4.99         |
| Pro   | 30                       | ~$1.50                | $9.99         |
| Admin | no monthly limit         | owner only            | not sold               |

- Free: a month starts on the 1st (UTC).
- Paid (decided 2026-12-02): disputes count per paid period, from the day of payment to the next one
  (`creem_subscriptions.current_period_start` / `current_period_end`), so each payment gives exactly its
  plan's number. The first version counted from the purchase to the 1st and then from the 1st again, which
  gave a mid-month buyer two limits for one payment. Plus ↔ Pro keeps the period. After a cancelled plan
  ends the person is Free, counted from the 1st, disputes of the paid period in this month included.
  The «resets on» date is the next payment, or the 1st after a cancelled plan ends (`limitResetsAt`).
- Counted: disputes for two the person created (side A), chat disputes they created, and arbitration
  cases they opened on a deal (the first message to Dreddi on a promise with another side), by account, so disputes made as a guest and adopted on sign-in count too.
- Not counted: joining as the opponent, taking a side or writing an argument in a chat dispute,
  disputes started from the Telegram bot.
- Arbitration (decided 2026-12-02): opening a case on a deal counts as 1 dispute for whoever writes first.
  The other side's replies, later messages and approvals are free; the beta limits stay (30 messages a case,
  100 a person a day). «Перевірка Дредді» on a promise to oneself (`isSelfPromise`) is free: without it such a
  promise cannot be closed. Cases opened before 2026-12-02 were in November, so the month count skips them.
  Arbitration opens only once the other side accepted the invite (decided 2026-12-02): before that they have
  not agreed to the promise, and an invite that expires would close the case with the dispute already spent.
- The daily anti-abuse limits apply to every plan, Admin included: 10 disputes a day of each kind
  per person, 30 per IP, 300 verdicts a day for the whole service, and the daily AI budget
  (`AI_DAILY_BUDGET_USD`).

## Guests

A guest (no account) takes part in **one** dispute without signing in: creates a dispute for two,
joins one as the opponent, or creates a chat dispute. For the next one they must sign in; what they
typed is kept through sign-in, also by a magic link in a new tab (see `docs/guest-first-promise.md`). Voting in a chat dispute is never limited.

The guest is recognised by the browser token cookie, so another browser starts over. Accepted: the
limit is soft, and the account is where the real limit lives.

## What people see

- Guest after their one dispute: «Щоб створити ще спір, увійдіть» / «Щоб приєднатися до спору,
  увійдіть», with a sign-in button instead of the anonymous option.
- Account with 2 or fewer disputes left: «Цього місяця лишилось 2 спори з 3» under the send button.
- Account with none left (since 2026-12-04): the send button itself is replaced by a green
  «Більше суперечок» button to /pricing, in its place and style (`MoreDisputesLink`), and under it,
  right-aligned at 12px, «Ліміт цього місяця вичерпано (3 з 3). Нові суперечки можна буде створити
  з 1 грудня.». The same in all three places: a dispute for two (`decide/new/page.tsx`), a chat
  dispute (`decide/new/ChatForm.tsx`) and arbitration on a promise (`promises/[id]/JudgePanel.tsx`).
  Green was chosen over a secondary button on purpose: once the limit is used up it is the only way on.
  Before: the send button was disabled and a secondary «Більше суперечок» sat under the text.
  The count line (2 or fewer left) links to /pricing too.
- Known cosmetic quirk, left as is: on arbitration an Admin (unlimited, `left: null`) still sees
  «рахується як 1 суперечка», because the check is `left !== 0`.
- `/pricing` (footer «Тарифи»): Free, Plus and Pro with price, disputes a month and price per dispute;
  the person's own plan is marked «Ваш тариф». Where checkout is not open (see Payment), «Перейти на Plus / Pro» saves a
  request with the plan (`plan_requests.plan`, the latest click wins) and says payments are being set up.
- Profile settings, last section before feedback and sign-out: «Тариф» opens to the plan, disputes
  used this month and a button to /pricing that closes the panel (`PlanSummary.tsx`).

Texts are the first version, to be adjusted after testing.

## Switches and admin tasks

- Limits are on by default. `PLAN_LIMITS_ENABLED=false` in Vercel turns every plan limit off without
  a deploy (the daily anti-abuse limits stay).
- Set a plan by hand: `update profiles set plan = 'plus' where id = '…';`
  Only the server and the owner can change a plan: a trigger (`profiles_guard_server_fields`) keeps
  browsers from setting it on their own profile.
- Requests for more: `select r.created_at, r.plan, p.handle, p.display_name from plan_requests r join profiles p on p.id = r.user_id order by r.created_at desc;`
  (the email is in `auth.users`).

## Payment (Creem)

- «Перейти на Plus / Pro» → `POST /api/creem/checkout` creates a Creem checkout (`metadata.user_id`) and
  the browser goes to Creem's page. Creem sends the person back to `/pricing?paid=<plan>`, which only says
  the payment went through; the plan changes by webhook.
- `POST /api/creem/webhook` (signature: `creem-signature`, hex HMAC-SHA256 of the raw body with
  `CREEM_WEBHOOK_SECRET`). `checkout.completed` and `subscription.*` store the subscription in
  `creem_subscriptions` and set `profiles.plan` (paid: active, trialing, past_due, scheduled_cancel; the
  admin's plan is never touched). `refund.created` cancels a subscription still running, so a refund
  moves the account to Free as the terms say.
- Plus ⇄ Pro: `POST /api/creem/change-plan` moves the same subscription to the other product. Up uses
  `proration-charge-immediately` (the difference for the rest of the month now); down uses `proration-none`
  (no credit back, the next renewal bills the lower price), so Pro can't be used for a month and then
  refunded by moving down. Creem has no preview, so the amount on the confirmation is our estimate.
- «Керувати підпискою» in «Тариф» → `POST /api/creem/portal` → Creem's customer portal (cancel, resume,
  card, invoices). Creem requires that people can cancel from inside the product.
- Who can pay: `CREEM_CHECKOUT_ALL=true` (everyone) or the account ids in `CREEM_TESTER_IDS`; others keep
  the request flow. Vercel env: `CREEM_API_KEY` (a `creem_test_` key goes to Creem's test API),
  `CREEM_WEBHOOK_SECRET`, `CREEM_PRODUCT_PLUS`, `CREEM_PRODUCT_PRO`, plus one of the two above.

## Code

- `src/lib/billing/plans.ts` — plans, numbers, the flag (no database access; shared with the client).
- `src/lib/billing/creem.ts`, `creemServer.ts` — Creem: statuses, signature, checkout, webhook, portal.
- `src/lib/billing/server.ts` — plan of a person, disputes this month, guest check,
  `checkDisputeAllowance` (called when a dispute is created or joined), plan requests.
- `src/app/api/decide/allowance` and `src/app/api/decide/plan-request` — what the pages ask.
- `src/app/decide/shared.tsx` — `useAllowance`, `AllowanceNote`, `SignInPrompt`, `limitReached`,
  `MoreDisputesLink`.
- Migrations: `20261127090000_profiles_plan.sql`, `20261128090000_plan_tiers_and_requests.sql`,
  `20261201090000_plan_requests_plan.sql`, `20261210120000_creem_subscriptions.sql`.

## Next phases

1. **Now:** watch how many people hit the limit and ask for more (`plan_requests`).
2. **Payment (phase 2)**, once tens of people a month ask for more: a sole proprietor (ФОП) and
   acquiring (Monobank, WayForPay or LiqPay), Plus and Pro for sale.
3. **Telegram communities (phase 3)**, once there are live groups beyond the owner's: a plan paid
   by the group admin.
