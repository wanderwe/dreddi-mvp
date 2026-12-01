-- Which plan a request is for (the «Перейти на Plus / Pro» buttons on /pricing). One request per
-- account: a later click replaces the plan. Earlier requests (from «Хочу більше спорів») stay null.

alter table public.plan_requests
  add column if not exists plan text check (plan in ('plus', 'pro')),
  add column if not exists updated_at timestamptz not null default now();
