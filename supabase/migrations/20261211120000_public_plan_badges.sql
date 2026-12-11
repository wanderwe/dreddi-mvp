-- Plus/Pro badge next to the name on public profiles (/u/<handle>, the /u list). Browsers cannot read
-- profiles.plan, so this view hands out only what the badge needs: the handle and a paid plan, for
-- public profiles only. Free and admin show nothing. Read-only: a single-table view is otherwise
-- updatable through its owner, so everything but SELECT is revoked.

create or replace view public.public_plan_badges as
select p.handle, p.plan
from public.profiles p
where p.handle is not null
  and p.is_public_profile is true
  and p.plan in ('plus', 'pro');

revoke all on public.public_plan_badges from anon, authenticated;
grant select on public.public_plan_badges to anon, authenticated;
