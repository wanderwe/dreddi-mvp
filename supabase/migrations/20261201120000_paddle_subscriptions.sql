-- Paddle subscriptions, one per account (the latest). Written only by the server from Paddle's
-- notifications (/api/paddle/webhook); nobody reads it from a browser, so RLS is on with no policies.
-- The plan itself stays on profiles.plan, set from here. See src/lib/billing/paddleServer.ts.

create table if not exists public.paddle_subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  subscription_id text not null unique,
  customer_id text not null,
  price_id text,
  status text not null,
  current_period_end timestamptz,
  scheduled_cancel_at timestamptz,
  event_occurred_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.paddle_subscriptions enable row level security;
