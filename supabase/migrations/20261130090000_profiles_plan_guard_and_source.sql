-- 1. Only the server or the owner may set a plan. People may insert and update their own profile row
--    (profiles_insert_own / profiles_update_own), so without this anyone signed in could make themselves
--    'admin' straight through the API. Column grants cannot narrow the table-wide grants, so a trigger does it.
-- 2. Where a person first came from (utm_source / utm_campaign), saved once when the profile is made.
--    See src/lib/signupSource.ts.

alter table public.profiles
  add column if not exists signup_source text check (signup_source ~ '^[a-z0-9_.-]{1,40}$'),
  add column if not exists signup_campaign text check (signup_campaign ~ '^[a-z0-9_.-]{1,60}$');

create or replace function public.profiles_guard_server_fields()
returns trigger
language plpgsql
as $$
begin
  -- anon and authenticated are requests from browsers; the server (service_role) and the owner pass.
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.plan := 'free';
    else
      new.plan := old.plan;
      new.signup_source := old.signup_source;
      new.signup_campaign := old.signup_campaign;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_server_fields on public.profiles;
create trigger profiles_guard_server_fields
  before insert or update on public.profiles
  for each row execute function public.profiles_guard_server_fields();
