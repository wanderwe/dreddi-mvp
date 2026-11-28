-- Plans, phase 1: Free 5, Plus 30 and Pro 150 disputes a month, Admin without a monthly limit
-- (see docs/plans-and-limits.md), and the requests for a bigger plan while there is no payment yet.

alter table public.profiles drop constraint if exists profiles_plan_check;
alter table public.profiles
  add constraint profiles_plan_check check (plan in ('free', 'plus', 'pro', 'admin'));

-- One row per person who asked for more disputes; read by the owner, written only by the server.
create table if not exists public.plan_requests (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.plan_requests enable row level security;
