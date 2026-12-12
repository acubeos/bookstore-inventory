-- Block 8: multi-book sales (cart). Run in Supabase SQL Editor.
-- Adds a sale_group column to link items in one checkout, plus an atomic
-- process_cart_sale RPC that validates all stock, applies credit once to the
-- cart total, and splits payment/due across the item rows.
--
-- Credit rules:
--   1. Credit covers the cart first.
--   2. Any leftover credit pays down the customer's OLD outstanding debt
--      (oldest unpaid sale rows first).
--   3. Any overpayment becomes new credit.

alter table sales add column if not exists sale_group uuid;

create or replace function process_cart_sale(
  p_customer_id uuid,
  p_items jsonb,
  p_amount_paid numeric
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group uuid := gen_random_uuid();
  v_credit numeric := 0;
  v_total numeric := 0;
  v_credit_used numeric;
  v_remaining_credit numeric;
  v_remaining_paid numeric;
  v_old_debt numeric := 0;
  v_apply numeric;
  item jsonb;
  v_book uuid;
  v_qty integer;
  v_price numeric;
  v_stock integer;
  v_title text;
  v_item_total numeric;
  v_c numeric;
  v_after numeric;
  v_p numeric;
  v_due numeric;
  r record;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty';
  end if;

  select credit_balance into v_credit from customers where id = p_customer_id for update;
  if not found then
    raise exception 'Customer not found';
  end if;

  -- Pass 1: lock every book, validate stock, compute cart total
  for item in select * from jsonb_array_elements(p_items) loop
    v_book := (item ->> 'book_id')::uuid;
    v_qty := (item ->> 'qty')::integer;
    v_price := (item ->> 'unit_price')::numeric;
    if v_qty is null or v_qty < 1 then
      raise exception 'Invalid quantity';
    end if;
    select stock_qty, title into v_stock, v_title from books where id = v_book for update;
    if not found then
      raise exception 'Book not found';
    end if;
    if v_stock < v_qty then
      raise exception 'Only % of "%" in stock', v_stock, v_title;
    end if;
    v_total := v_total + (v_qty * v_price);
  end loop;

  v_credit_used := least(coalesce(v_credit, 0), v_total);
  v_remaining_credit := v_credit_used;
  v_remaining_paid := coalesce(p_amount_paid, 0);

  -- Pass 2: insert one row per item, allocating credit then cash in order
  for item in select * from jsonb_array_elements(p_items) loop
    v_book := (item ->> 'book_id')::uuid;
    v_qty := (item ->> 'qty')::integer;
    v_price := (item ->> 'unit_price')::numeric;
    v_item_total := v_qty * v_price;
    v_c := least(v_remaining_credit, v_item_total);
    v_remaining_credit := v_remaining_credit - v_c;
    v_after := v_item_total - v_c;
    v_p := least(v_remaining_paid, v_after);
    v_remaining_paid := v_remaining_paid - v_p;
    v_due := v_after - v_p;

    insert into sales (book_id, customer_id, qty, unit_price, total, amount_paid, balance_due, sold_by, sale_group)
    values (v_book, p_customer_id, v_qty, v_price, v_item_total, v_p, v_due, auth.uid(), v_group);

    update books set stock_qty = stock_qty - v_qty where id = v_book;
  end loop;

  -- Money available to pay down OLD debt: leftover credit + any overpayment.
  -- Credit is never banked while the customer still owes money.
  v_remaining_credit := (coalesce(v_credit, 0) - v_credit_used)
    + greatest(coalesce(p_amount_paid, 0) - (v_total - v_credit_used), 0);

  if v_remaining_credit > 0 then
    for r in
      select id, balance_due from sales
      where customer_id = p_customer_id
        and balance_due > 0
        and sale_group is distinct from v_group
      order by sold_at asc
      for update
    loop
      exit when v_remaining_credit <= 0;
      v_apply := least(v_remaining_credit, r.balance_due);
      update sales set balance_due = balance_due - v_apply where id = r.id;
      v_remaining_credit := v_remaining_credit - v_apply;
    end loop;
  end if;

  -- Only what's left after clearing all debt is kept as credit
  update customers
  set credit_balance = v_remaining_credit
  where id = p_customer_id;

  return v_group;
end;
$$;

grant execute on function process_cart_sale(uuid, jsonb, numeric) to authenticated;
