-- Block 10: sales totals by period (for the manager dashboard chart).
-- Run in Supabase SQL Editor.

create or replace function sales_totals(p_period text, p_limit integer default 12)
returns table (bucket timestamptz, total numeric)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_step interval;
begin
  if p_period not in ('day', 'week', 'month', 'year') then
    raise exception 'Invalid period: %', p_period;
  end if;

  v_step := case p_period
    when 'day' then interval '1 day'
    when 'week' then interval '1 week'
    when 'month' then interval '1 month'
    when 'year' then interval '1 year'
  end;

  return query
    select date_trunc(p_period, s.sold_at) as bucket,
           sum(s.total) as total
    from sales s
    where s.sold_at >= date_trunc(p_period, now()) - ((p_limit - 1) * v_step)
    group by 1
    order by 1;
end;
$$;

grant execute on function sales_totals(text, integer) to authenticated;
