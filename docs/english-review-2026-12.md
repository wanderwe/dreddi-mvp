# English copy review (2026-12-10)

A native-editor pass over every English text on the site: interface (`src/messages/en.json`), home
(`landingCopy.ts`), Why (`whyCopy.ts`), notifications (`notifications/copy.ts`), emails (`notifications/email.ts`),
the Telegram bot (`telegram/texts.ts`) and the legal pages. All of it applied on 2026-12-10, plus «Terms of
Service» everywhere (the nav said «Terms of Use») and the invite page's condition texts.

Marks: **M** changes the meaning or reads as a mistake to a native speaker; **S** unnatural but understandable.

## 1. Words used across the whole site

| | Now | Natural | Why |
|---|---|---|---|
| M | Fulfilled (status, filters, profile, home: «Fulfilled», «On-time outcomes») | **Kept** («Kept on time») | In English you *keep* a promise. «Fulfilled» sounds like an order being shipped. The arbitration already says «Kept / Not kept», so the site uses two words for one thing. |
| M | Executor (roles, «I'm the executor», «Other executor», «The executor has not marked…») | **the person who promised** / «I promised», «Promised to me» | «Executor» in English is the person who carries out a will. |
| M | Counter-obligation (form, invite, timeline, notifications) | **Condition** («What you get in return») | Legal term from «зустрічне зобов'язання»; nobody says it. |
| M | Responsibilities / responsible side («No active responsibilities», «Responsibility is now active», «Only fulfilled responsibilities…», «Responsible side») | **promises** / «Promised by» | Literal from «відповідальність». |
| M | Not delivered («Mark as not delivered?», «Not delivered after deadline») | **Not kept** / «Not done by the deadline» | «Delivered» is about parcels. |
| M | deal, counterparty, agreement in emails and some notifications («You have a new deal invite», «Your counterparty accepted the invite», «The deal was marked as not delivered», «Deal is overdue», «Deal due soon») | promise, the other person | Old wording from before «угода → обіцянка»; the emails are not run through the wording swap. |
| M | «Quotes» in English texts («{title}», «Deleted account», «{position}», «{question}» in the bot, arbitration, timeline, privacy) | “Quotes” | Guillemets are Ukrainian punctuation; English uses “ ”. |
| S | Title Case: «Public Promise», «Why Dreddi Exists» | Sentence case: «Public promise», «Why Dreddi exists» | The rest of the site uses sentence case. |
| S | Em dashes in Why («For yourself — discipline»), the landing «You don’t want lawyers yet — but…», the Why SEO title | colon / full stop | Our rule: no em dashes. |

## 2. Interface (en.json)

| | Key | Now | Natural |
|---|---|---|---|
| M | publicProfile.publicDealsTabs.execution / reaction | I deliver / For me | They promised / Promised to them (it is someone else's profile) |
| M | promises.list.tabs.executorMe / executorOther | I'm the executor / Other executor | I promised / Promised to me |
| M | promises.detail.publicVisibility.confirmedOnly | Only fulfilled responsibilities can be shown publicly | Only kept promises can be made public |
| M | notifications.types.invite_followup.description | Responsibility is now active | The promise is now active |
| M | notifications.types.counter_condition_rejected.description | The creator did not accept your obligation | The creator didn't accept your condition |
| M | promises.status.awaitingCreatorConfirmation | Pending condition confirmation | Waiting for the creator to accept the condition |
| M | publicProfile.streak.zero | Start fulfilling promises in a row as responsible side to launch your streak | Keep promises in a row to start a streak |
| M | publicProfile.streak.nonZero | {count} promises fulfilled in a row as responsible side | {count} promises kept in a row |
| M | promises.new.prediction.reasons.hasDeadline | a clear deadline improves clarity | a clear deadline helps |
| M | promises.new.prediction.reasons.clearDetails / unclearDetails | clear promise details improve clarity / unclear promise details increase ambiguity | clear details help / vague details make it harder to judge |
| M | decide.group.create | Call the chat | Create for the chat |
| M | decide.group.invite | Call someone else: the more people, the better | Invite more people: the more, the better |
| S | profileSettings.domainsLabel (also privacy) | Fields of activity | What you do |
| S | profileSettings.emailDescription | Transactional emails for invites and deadline reminders | Emails about invites and deadline reminders |
| S | profileSettings.deadlineDescription | When enabled, you receive reminders before a promise with a deadline ends | Get reminders before a promise is due |
| S | profileSettings.plan.ends | Subscription canceled, {plan} stays active until {date} | Your subscription is canceled. {plan} stays active until {date}. |
| S | profileSettings.errors.notAuthenticated, landing errors | Not authenticated | You're not signed in |
| S | promises.detail.acceptedBySecondSide | Accepted by second side | Accepted by the other side |
| S | promises.detail.noInviteToken | No invite token yet. Press “Generate” to create one. | No invite link yet. Tap Generate to create one. |
| S | promises.detail.publicStatus.waitingOtherSide | Public proposed, waiting for the other side | Proposed as public, waiting for the other side |
| S | promises.detail.closedWithoutCounterparty | Closed, counterparty unconfirmed | Closed without the other side's confirmation |
| S | promises.detail.reminderCopy.tooltip | Copy messenger reminder text (includes promise link) | Copy a reminder to send in a messenger (with the link) |
| S | promises.detail.publicAgreementLink.helper | A page for monitoring this promise | A page where anyone can follow this promise |
| S | promises.new.prefill.* | Prefilled from expired promise | Filled in from an expired promise |
| S | promises.new.fields.executorHelper | Choose who is responsible for execution | Choose who's making the promise |
| S | promises.new.visibility.public.helper | Visible on your public profile, demonstrating transparency and reliability | Shown on your public profile, so others see you keep your word |
| S | promises.new.prediction.chance / bands | Chance of fulfillment / Strong chance of fulfillment | Chance it's kept / Likely to be kept |
| S | promises.new.prediction.reasons.strongFulfillmentHistory / lowFulfillmentHistory | you have a strong fulfillment history / your low fulfillment history increases risk | you usually keep your promises / you often don't keep promises, which raises the risk |
| S | promises.new.group.helper | Optional: attach this promise to a group to view related context together | Optional: add it to a group to keep related promises together |
| S | promises.list.waitingNoteCounterparty | Creator marked this complete. Please confirm or dispute. | The other side marked this done. Confirm or dispute it. |
| S | promises.list.reminder.count | Reminded {count} time(s) | Reminded {count} times (plural forms) |
| S | promises.notDeliveredModal.body | The executor has not marked the promise as completed after the deadline. Are you sure it was not fulfilled? | The deadline has passed and it isn't marked as done. Are you sure the promise wasn't kept? |
| S | promises.confirm.success.confirmed | {entity} fulfilled. Redirecting… | Marked as kept. Redirecting… |
| S | invite.invitedSideLabel | Invited side | Invited person |
| S | invite.publicProposal.title | This promise is PUBLIC | This promise is public |
| S | invite.acceptCta | Accept and take responsibility | Accept the promise |
| S | auth.login.back | Back to landing | Back to home |
| S | auth.login.secure | Secure, zero-password access | Secure sign-in, no password needed |
| S | auth.login.sentBody | Enter the code from the email or open its link | Enter the code from the email or tap the link in it |
| S | publicProfile.emptyStatus / emptyInProgress / emptyOverdue | No active / in-progress / overdue responsibilities | No active / ongoing / overdue promises |
| S | publicProfile.reputationDetails.trackRecord.activeDays | active {count} {label} | active for {count} days |
| S | notifications.types.marked_completed.description | Promise marked completed, confirm or dispute | Marked as done. Confirm or dispute it. |
| S | notifications.types.confirmed.title / description | Outcome fulfilled / The other party marked the promise as fulfilled. Review the outcome details. | Promise kept / The other side confirmed the promise was kept. |
| S | notifications.types.disputed.description | The promise was disputed, check details | The promise was disputed. Check the details. |
| S | notifications.types.due_soon.description | Check the promise details and plan completion. | Check the details and plan to finish it. |
| S | feedback.categories.confusingUx | Confusing UX | Something's confusing |
| S | groups.deals.unlink | Unlink | Remove from group |
| S | groups.list.dealCount | {count} promises | 1 promise / {count} promises (plural forms) |
| S | groups.dealLine.iAmResponsible / otherResponsible | You are the responsible side / The other side is responsible | You made this promise / Promised to you |
| S | publicAgreement.noDetails | The promise text is captured in the title | No details beyond the title |
| S | publicAgreement.flowTitle | Status flow | Progress |
| S | publicAgreement.participants.acceptedBy / counterpartyFallback, agreementEmbed.party | Responsible side / Responsible | Promised by |
| S | publicAgreement.timeline.completedDescription | The responsible side reported that the commitment was fulfilled | The person who promised said it's done |
| S | publicAgreement.timeline.confirmedBySilence | Counted without an answer | Counted as kept (no reply) |
| S | agreementEmbed.liveNote | Public status updates in Dreddi | Live status on Dreddi |
| S | arbitration.countsAsDispute | Contacting Dreddi counts as 1 dispute. | Asking Dreddi counts as one dispute. |
| S | arbitration.placeholder.check | Tell what was done or what went wrong, and add evidence | Tell Dreddi what was done or what went wrong, and add evidence |
| S | decide.join.previewFallback | You're called to Dreddi to settle a dispute | Someone wants Dreddi to settle a dispute with you |
| S | decide.outsider.ongoing | The dispute is still going, the verdict will appear here | This dispute is still going. The verdict will appear here. |
| S | decide.opponentEmpty | The reply of whoever you send the link to will show here | Whoever you send the link to will reply here |
| S | decide.identityAsk | Sign in or continue without? | Sign in, or continue without an account? |
| S | decide.group.closeHint | …Manually, you close it whenever you like… | …Or close it yourself whenever you like… |
| S | decide.group.pick | I'm with this | I'm on this side |
| S | common.errors.sessionExpired | Your session ended. Please sign in again. | Your session has expired. Please sign in again. |

## 3. Home and Why

| | Now | Natural |
|---|---|---|
| S | On-time outcomes: 92% · «Only fulfilled deals with a due date count here» | Kept on time: 92% · «Only kept promises with a deadline count» |
| S | Why SEO: «Why Dreddi Exists — Dreddi» · «Record your promises and dispute stakes.» | «Why Dreddi exists · Dreddi» · «Record promises and settle disputes.» |
| S | Promising yourself is the easiest | Promises to yourself are the easiest to make |
| S | An open profile shows how you keep your word | A public profile shows how you keep your word |
| S | For yourself — discipline / For others — trust / Over time — reputation | kept as is: the Why page is the one place with dashes, as in Ukrainian |
| S | Dreddi exists so a word means something again | Dreddi exists so that giving your word means something again |

## 4. Emails (email.ts)

All the «deal» and «counterparty» texts: «You have a new deal invite», «Your counterparty accepted / declined the
invite», «Deadline in 24 hours / This deal is due soon / Review deadline», «Reminder from your counterparty»,
«Deal is overdue», subjects «Deal due soon», «Deal reminder», «Completion review reminder». Rewrite with
«promise» and «the other person». (The deadline reminders added on 2026-12-07 are already fine.)

## 5. Legal pages

| | Now | Natural |
|---|---|---|
| S | A dispute you create on the site: for two or for a chat | A dispute you create on the site, one-on-one or in a group chat |
| S | Moving from Plus to Pro takes effect at once, and the difference for the rest of the paid month is charged | Moving from Plus to Pro takes effect at once, and you pay the difference for the rest of the paid month |
| S | fields of activity | what you do |
| M | (content, not English) Privacy says visits use «no cookies and not linked to your account», but the site keeps a random visitor id in the browser for its own events and votes, and a cookie for guest disputes | add a line about these, in both languages |

## 6. Fine as is

The dispute flow («Who's right?», verdict, replies, stakes), the vote deck, deadline reminders, pricing, account
deletion, the Telegram bot texts apart from the quotes.

## 7. Ukrainian brought in line (2026-12-10)

The same places had the same bureaucratic Ukrainian, so both languages now use one set of words:

| Was | Now | en |
|---|---|---|
| Зустрічне зобов'язання | Умова («Що натомість») | Condition («What you get in return») |
| Виконавець / Я виконавець / Інший виконавець | Обіцяє / Я обіцяю / Обіцяють мені | Promised by / I promised / Promised to me |
| Відповідальна сторона, відповідальності | Обіцяє, обіцянки | Promised by, promises |
| Ініціатор / the creator (in sentences) | no subject: «Обіцянку відкликали…», «Вашу умову не прийняли», «Умову прийнято» | «…withdrawn before anyone accepted it», «Your condition wasn't accepted» |
| Ініціатор (label) | Хто створив | Created by |
| Результат дотримано | Обіцянку дотримано | Promise kept |
| Не виконано (as an outcome) | Не дотримано | Not kept |
| Я виконую / Для мене (someone's profile) | Дає / Отримує | They promised / Promised to them |
| Покликати чат | Отримати посилання | Get a link |

Plus about 120 phrases in the form, invite, profile, notifications and public promise page, «токен» → «посилання»,
«Транзакційні листи», «Не автентифіковано», the prediction reasons, «Незрозумілий UX», «Відв'язати», «Хід
статусу», and «сфери діяльності» → «чим ви займаєтесь» in the privacy policy. Present tense («Я обіцяю», «Обіцяє»)
keeps the role labels free of gender.

«Автор обіцянки» was tried and dropped the same day: when you record «someone promises me», it reads as the one who
promised. The group chat keeps «закриє автор» / «the creator closes it»: there it can only mean who started the chat
dispute. Name fallbacks are «Без імені» / «No name» and «Інша сторона» / «The other side», not role labels.
