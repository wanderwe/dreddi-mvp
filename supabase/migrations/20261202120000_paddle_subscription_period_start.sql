-- When the current paid period began (Paddle's current_billing_period.starts_at). A paying person's disputes
-- are counted per paid period, from this moment to current_period_end, not per calendar month (decided 2026-12-02).
alter table public.paddle_subscriptions add column if not exists current_period_start timestamptz;
