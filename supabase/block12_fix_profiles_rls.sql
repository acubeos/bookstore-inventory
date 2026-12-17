-- Block 12 (v2): fix "infinite recursion detected in policy for relation profiles" (42P17)
-- and make sure signed-in users can still read profiles.
-- Run the WHOLE script in the Supabase SQL Editor and check for errors.

-- 1. Helper: is the caller a manager? SECURITY DEFINER bypasses RLS, so no recursion.
create or replace function is_manager()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles where user_id = auth.uid() and role = 'manager'
  );
$$;

revoke all on function is_manager() from public;
grant execute on function is_manager() to authenticated;

-- 2. Drop every existing policy on profiles (including any recursive one added
--    in the dashboard).
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
  loop
    execute format('drop policy %I on profiles', p.policyname);
  end loop;
end $$;

-- 3. All signed-in users can read profiles (needed for the Team list and names).
create policy "read profiles" on profiles
  for select to authenticated using (true);

-- 4. Manager policies on other tables use the helper (no self-query).
drop policy if exists "manager write books" on books;
create policy "manager write books" on books for all
  to authenticated using (is_manager()) with check (is_manager());

drop policy if exists "manager edit customers" on customers;
create policy "manager edit customers" on customers for update
  to authenticated using (is_manager()) with check (is_manager());

drop policy if exists "manager delete customers" on customers;
create policy "manager delete customers" on customers for delete
  to authenticated using (is_manager());

-- 5. Verify: should list exactly one policy on profiles ("read profiles").
select policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and tablename = 'profiles';
