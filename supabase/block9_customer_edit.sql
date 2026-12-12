-- Block 9: manager-only customer editing. Run in Supabase SQL Editor.
-- Deleting customers is not supported — no DELETE policy exists, so the
-- database refuses it for every role.

-- Manager-only update policy (idempotent)
drop policy if exists "manager edit customers" on customers;
create policy "manager edit customers" on customers for update
  using (exists (select 1 from profiles where user_id = auth.uid() and role = 'manager'))
  with check (exists (select 1 from profiles where user_id = auth.uid() and role = 'manager'));

-- Remove any previously created delete policy
drop policy if exists "manager delete customers" on customers;
