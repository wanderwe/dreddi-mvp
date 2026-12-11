-- The admin profile shows the Pro badge too (decided 2026-12-11): admin keeps its unlimited disputes,
-- only the badge says Pro. Free still shows nothing. Same handle and plan columns as before.

create or replace view public.public_plan_badges as
select p.handle,
       case when p.plan = 'admin' then 'pro' else p.plan end as plan
from public.profiles p
where p.handle is not null
  and p.is_public_profile is true
  and p.plan in ('plus', 'pro', 'admin');

revoke all on public.public_plan_badges from anon, authenticated;
grant select on public.public_plan_badges to anon, authenticated;
