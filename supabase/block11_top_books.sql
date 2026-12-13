-- Block 11: top selling books (for the manager dashboard chart).
-- Run in Supabase SQL Editor.

create or replace function top_selling_books(p_limit integer default 10)
returns table (book_id uuid, title text, author text, qty bigint, revenue numeric)
language sql
security definer
set search_path = public
as $$
  select b.id,
         b.title,
         b.author,
         sum(s.qty)::bigint as qty,
         sum(s.total) as revenue
  from sales s
  join books b on b.id = s.book_id
  group by b.id, b.title, b.author
  order by 4 desc, 5 desc
  limit p_limit;
$$;

grant execute on function top_selling_books(integer) to authenticated;
