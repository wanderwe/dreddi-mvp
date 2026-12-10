-- Creem subscriptions, one per account (the latest), in place of paddle_subscriptions. Written only by the
-- server from Creem's webhooks (/api/creem/webhook); nobody reads it from a browser, so RLS is on with no
-- policies. The plan itself stays on profiles.plan, set from here. See src/lib/billing/creemServer.ts.
-- paddle_subscriptions is left in place and dropped later, once nothing reads it.

create table if not exists public.creem_subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  subscription_id text not null unique,
  customer_id text not null,
  product_id text,
  status text not null,
  -- When the person first started paying, kept from the first subscription (a record only).
  started_at timestamptz,
  -- The paid period: disputes are counted from its start to its end (see countFrom in plans.ts).
  current_period_start timestamptz,
  current_period_end timestamptz,
  -- Set while a cancellation waits for the end of the paid period (status scheduled_cancel).
  scheduled_cancel_at timestamptz,
  -- created_at of the last webhook event applied: an older event arriving late changes nothing.
  event_created_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.creem_subscriptions enable row level security;
