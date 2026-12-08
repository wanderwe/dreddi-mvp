# Deadline reminders

Since 2026-12-07. What Dreddi sends around a promise's deadline, to whom and in what words. The reels
promise «Dreddi reminds, not you», so this is the part of the product that has to keep that word.

Supersedes the reminder parts of `notifications-as-built.md` and `reminder-system-audit-2026-04-10.md`.

## Schedule

| To whom | When | Type | Title (uk / en) |
|---|---|---|---|
| The one who promised (also a promise to oneself) | halfway through, only if the promise is longer than a month (since 2026-12-08) | `reminder_halfway` | Пройшла половина строку / Halfway there |
| | a week before, only if the promise is longer than two weeks | `reminder_due_week` | До дедлайну тиждень / One week left |
| | a day before; 2 hours before if the promise was made less than a day ahead | `reminder_due_24h` | До дедлайну менше доби / Due in less than a day |
| | at the deadline | `deadline_passed` | Дедлайн минув / Deadline passed |
| | 3 days after | `deadline_passed_3d` | Обіцянка досі відкрита / Still open |
| | 7 days after, the last one | `deadline_passed_7d` | Останнє нагадування / Last reminder |
| The one it was promised to | at the deadline, once | `outcome_check` | Обіцянку виконали? / Was it kept? |
| The author, while the other side has not accepted | a day before (or 2 hours) | `not_accepted_reminder` | Обіцянку ще не прийняли / Not accepted yet |

After 7 days past the deadline: silence. The promise stays active in the list. Before 2026-12-07 the
overdue reminder repeated every 3 days with no end (up to 60 times on one promise, none read).

Reminders stop by themselves once the promise is no longer `active` (marked done, confirmed, disputed).

### Who is who

- The one who promised: `resolveExecutorId`. In «promised to me» by someone not on Dreddi there is
  nobody to remind.
- The one it was promised to: `resolveCounterpartyId`, or the author watching a promise that went
  ahead without the other side (`activated_without_counterparty`). Never the same person as the one
  who promised, so a promise to oneself gets no «was it kept?».
- «Was it kept?» is not sent while a counter-condition is unmet: confirming is blocked then.
- Followers of a public promise hear once, at the deadline (`public_agreement_deadline`).

## Words

Every text names the promise as its author typed it (`{title}`, inserted after the
«agreement → promise» swap, so a title with «deal» stays as written). Full texts:
`src/lib/notifications/copy.ts`. Rules followed: «ви» as on the rest of the site, one sentence without
a period, two or more with periods, no em dashes.

Left out on purpose:
- **Dates and times.** The server does not know the reader's time zone; «until 14 December» for a
  01:30 Kyiv deadline would show the 13th. «Tomorrow» is avoided for the same reason.
- **The other side's name.** «Макс виконав» / «Оля виконала» depends on gender, which a name does not
  tell. «Обіцянку виконали?» instead.

## Channels

Each reminder is one notification row; from it the same title and text go:
- to the notifications page (bell in the header, «Сповіщення» in the phone menu). These types have
  no UI translation key, so the page shows the stored text with the promise name;
- by web push, to people who turned push on;
- by email, if email notifications are on. The letter repeats the notification in the reader's
  language, the subject is «{title}: «{promise}»», the button and footer are translated. Text from
  people is escaped in the HTML.

The person's «deadline reminders» setting turns all of these off.

## How it runs

- `/api/notifications/cron`, called by cron-job.org every few minutes. It reads active promises with a
  deadline from 8 days ago on, with no end (a long promise's halfway point comes months ahead) and asks `planDeadlineReminders` (pure, in
  `src/lib/notifications/deadlineReminders.ts`) what is due now.
- Each step has a window with an end. If the cron was down, only the latest step goes, and promises
  long past their deadline stay quiet.
- Each step goes once: the dedupe key holds the step, the person and the deadline
  (`reminder_overdue_3:{promise}:{user}:{deadline}`), so a moved deadline starts the schedule over.
- Tests: `tests/reminder-behavior.test.ts`.
- Migrations `20261207120000_deadline_reminders.sql` (the new types, and the email log columns) and
  `20261208120000_reminder_halfway.sql`.

## Email log

`notification_email_sends` and `notifications.last_email_attempt_*` record every letter (sent, failed,
turned off). They were written by the code since June 2026, but the columns never reached prod, every
write failed silently and the log stayed empty until 2026-12-07. The June migrations that add them
(`20260606100000`, `20260606120000`) must not be applied: they also narrow the type check.

## Not done

- **Time zone.** Stored per person, it would allow «until 18:00» and no push at night (a 01:30
  deadline now gives a push at 01:31).
- **Email volume.** Up to 5 letters per promise for the one who promised; the free Resend plan
  (100 a day) is shared with sign-in emails.
- **Manual «Remind».** Removed from the promise list earlier and not brought back: Dreddi reminds
  instead of the person.
- Not checked in the browser: that the promise page shows «kept / not kept» to the one it was promised
  to when they open it from «Was it kept?». The server allows it.
