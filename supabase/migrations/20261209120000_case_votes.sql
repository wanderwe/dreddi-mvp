-- «Хто правий? Голосуй» (2026-12-09): votes on the disputes we publish for voting (/vote and the home card).
-- The disputes themselves live in code (src/lib/vote/cases.json); only the votes are stored.
-- Apply BEFORE deploying: the vote route writes here, and the events check refuses the new names.

CREATE TABLE IF NOT EXISTS public.case_votes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  case_id text NOT NULL CHECK (char_length(case_id) <= 64),
  side text NOT NULL CHECK (side IN ('A', 'B', 'both')),
  -- The random id the browser keeps (the same as in product_events): one vote per browser per dispute.
  visitor text NOT NULL CHECK (char_length(visitor) <= 64),
  -- sha256 of the IP, to cap how many votes one address casts a day.
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (case_id, visitor)
);

CREATE INDEX IF NOT EXISTS case_votes_case_idx ON public.case_votes (case_id);
CREATE INDEX IF NOT EXISTS case_votes_ip_created_idx ON public.case_votes (ip_hash, created_at);

-- Written and read only by the server (service role).
ALTER TABLE public.case_votes ENABLE ROW LEVEL SECURITY;

-- Two new events: the vote list seen, a vote cast. The list is the current one plus these two.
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
    'vote_cast'
  ));
