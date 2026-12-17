-- Block 13: add email to profiles so the Team page can show it.
-- Run in Supabase SQL Editor.

alter table profiles add column if not exists email text;

-- Backfill existing rows from auth.users (run with service role / SQL editor).
update profiles p
set email = u.email
from auth.users u
where u.id = p.user_id
  and (p.email is null or p.email = '');

-- Keep it filled automatically for any profile created later.
create or replace function sync_profile_email() returns trigger
language plpgsql security definer as $$
begin
  if new.email is null or new.email = '' then
    select u.email into new.email from auth.users u where u.id = new.user_id;
  end if;
  return new;
end $$;

drop trigger if exists sync_profile_email on profiles;
create trigger sync_profile_email
before insert or update of user_id on profiles
for each row execute function sync_profile_email();
