-- When the paid subscription began (Paddle's started_at). In the month of purchase, disputes are counted
-- from this moment, so someone who buys Plus mid-month gets the full 10, not 10 minus what Free used.
alter table public.paddle_subscriptions add column if not exists started_at timestamptz;
