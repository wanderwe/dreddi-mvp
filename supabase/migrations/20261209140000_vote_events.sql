-- Two more events for «Хто правий? Тобі вирішувати» (2026-12-09): «Розсудити свою суперечку» tapped from the
-- deck (vote_cta), the full verdict opened (vote_full). Apply BEFORE deploying: the check refuses new names.
-- The list is the one from 20261209120000_case_votes.sql plus these two.
ALTER TABLE public.product_events DROP CONSTRAINT IF EXISTS product_events_name_check;
ALTER TABLE public.product_events
  ADD CONSTRAINT product_events_name_check CHECK (name IN (
    'promise_invite_open',
    'dispute_invite_open',
    'dispute_share',
    'dispute_card_view',
    'dispute_card_share',
    'dispute_card_start_own',
    'chat_dispute_open',
    'chat_dispute_side',
    'chat_dispute_share',
    'tg_bot_added',
    'tg_dispute_create',
    'tg_dispute_side',
    'tg_dispute_argument',
    'tg_dispute_verdict',
    'dispute_form_open',
    'dispute_form_start',
    'dispute_form_submit',
    'promise_form_open',
    'promise_form_start',
    'promise_form_submit',
    'login_open',
    'login_email_sent',
    'login_email_error',
    'login_code_ok',
    'login_oauth_click',
    'vote_view',
    'vote_cast',
    'vote_cta',
    'vote_full'
  ));
