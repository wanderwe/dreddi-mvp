// The events the product logs (see the product_events migration). Shared by the client and the route.
export const EVENT_NAMES = [
  "promise_invite_open",
  "dispute_invite_open",
  "dispute_share",
  "dispute_card_view",
  "dispute_card_share",
  "dispute_card_start_own",
  "chat_dispute_open",
  "chat_dispute_side",
  "chat_dispute_share",
  "tg_bot_added",
  "tg_dispute_create",
  "tg_dispute_side",
  "tg_dispute_argument",
  "tg_dispute_verdict",
  // The funnel from a visit to a created dispute or promise (since 2026-12-06): where people stop.
  // ref «<tab>-<who>» since 2026-12-08: tab duo | solo | chat, who as in funnelRef (e.g. «solo-instagram»).
  // Before, the ref was only «who», and the chat tab sent no start or submit.
  "dispute_form_open",
  "dispute_form_start",
  "dispute_form_submit",
  "promise_form_open",
  "promise_form_start",
  "promise_form_submit",
  "login_open",
  "login_email_sent",
  "login_email_error",
  "login_code_ok",
  "login_oauth_click",
  // «Хто правий? Тобі вирішувати» (since 2026-12-09): vote_view's ref is who came, as in funnelRef (from the
  // evening of 2026-12-09; before, always «page»); vote_cast, vote_full and vote_cta carry the dispute id.
  "vote_view",
  "vote_cast",
  "vote_cta",
  "vote_full",
  // vote_seen: a card shown (the dispute id), to tell skipped disputes from voted ones; vote_error: a vote the
  // server did not record (ref: the HTTP status or «network»). vote_view's ref is «home» or «form» from our own
  // links, «share» from a shared dispute; vote_cta «share-<dispute>» is the share button.
  // The courtroom (/court, since 2026-12-23) logs the same events: vote_view «court-<lang>-<who>» (the page opened),
  // vote_seen, vote_cast with the case id («lottery» Ukrainian, «lottery-en» English, separate sittings, and so on: once per browser on entering the hall; voted),
  // vote_seen «court-verdict-<case>» (saw the ruling), «court-ballot-<case>» (heard all the speeches and came to the vote; count visitors, not rows),
  // vote_cta «court-next-<case>» (went on to that case), «court-want-<case>» (wants a jury for an own dispute), «court-<case>» (then went to the form) and «court-more-<lang>» (to /vote, whose vote_view ref is then «court»),
  // (until 2027 verdict, ballot and want had <lang> in place of <case>, all for the lottery),
  // «to-court-<lang>» (from the end of the /vote deck to the courtroom).
  "vote_seen",
  "vote_error",
  // The day's first page in a browser (since 2026-12-12), any page: ref «<page>-<who>», see visitSource.ts.
  "visit",
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

export const isEventName = (value: unknown): value is EventName =>
  typeof value === "string" && (EVENT_NAMES as readonly string[]).includes(value);
