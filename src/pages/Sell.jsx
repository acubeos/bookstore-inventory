import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useOfflineQueue } from '../lib/offlineQueue'
import NumberInput from '../components/NumberInput'
import SearchSelect from '../components/SearchSelect'
import Toast from '../components/Toast'
import InvoiceModal, { buildInvoice } from '../components/InvoiceModal'

export default function Sell() {
  const [books, setBooks] = useState([])
  const [customers, setCustomers] = useState([])
  const [balances, setBalances] = useState({})
  const [today, setToday] = useState([])
  const [bookId, setBookId] = useState('')
  const [qty, setQty] = useState('1')
  const [cart, setCart] = useState([])
  const [customerId, setCustomerId] = useState('')
  const [paid, setPaid] = useState('')
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState('')
  const [toast, setToast] = useState('')
  const [invoice, setInvoice] = useState(null)

  const load = async () => {
    const { data: b } = await supabase.from('books').select('*').order('title')
    if (b) setBooks(b)
    const { data: c } = await supabase.from('customers').select('*').order('name')
    if (c) setCustomers(c)
    const { data: bal } = await supabase.from('customer_balances').select('*')
    if (bal) setBalances(Object.fromEntries(bal.map((x) => [x.customer_id, Number(x.balance)])))
    const start = new Date()
    start.setHours(0, 0, 0, 0)
    const { data: s } = await supabase.from('sales')
      .select('*, books(title), customers(name)')
      .gte('sold_at', start.toISOString())
      .order('sold_at', { ascending: false })
    if (s) setToday(s)
  }

  const { online, pending, pendingCount, failed, syncing, enqueue, sync, removeOp } =
    useOfflineQueue(load)

  useEffect(() => {
    load()
    const ch = supabase.channel('sell-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sales' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'books' }, load)
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [])

  const book = books.find((b) => b.id === bookId)
  const customer = customers.find((c) => c.id === customerId)
  const paidNum = Number(paid) || 0

  // --- Cart math ---
  const subtotal = cart.reduce((s, i) => s + i.qty * i.unit_price, 0)
  const credit = customer ? Number(customer.credit_balance || 0) : 0
  const creditUsed = Math.min(credit, subtotal)
  const afterCredit = subtotal - creditUsed
  const oldBalance = customerId ? (balances[customerId] || 0) : 0
  // Leftover credit + any overpayment go to old debt first; only what's
  // left after clearing all debt is kept as credit.
  const leftoverCredit = Math.max(0, credit - creditUsed)
  const overpay = Math.max(0, paidNum - afterCredit)
  const pool = leftoverCredit + overpay
  const creditToOldDebt = Math.min(pool, oldBalance)
  const oldBalanceAfter = oldBalance - creditToOldDebt
  const newCredit = pool - creditToOldDebt
  const newDue = Math.max(0, afterCredit - paidNum)
  const totalOwedAfter = oldBalanceAfter + newDue

  const inCartQty = (id) => cart.find((i) => i.book_id === id)?.qty || 0

  const addToCart = () => {
    if (!book) return
    const nQty = Number(qty)
    if (!nQty || nQty < 1) return setMsg('Quantity must be at least 1.')
    const already = inCartQty(book.id)
    if (already + nQty > book.stock_qty) {
      return setMsg(`Only ${book.stock_qty - already} more of "${book.title}" available.`)
    }
    setMsg('')
    setCart((c) => {
      const existing = c.find((i) => i.book_id === book.id)
      if (existing) {
        return c.map((i) => i.book_id === book.id ? { ...i, qty: i.qty + nQty } : i)
      }
      return [...c, { book_id: book.id, title: book.title, unit_price: Number(book.sale_price), qty: nQty }]
    })
    setBookId('')
    setQty('1')
  }

  const setItemQty = (id, q) => {
    if (q < 1) return setCart((c) => c.filter((i) => i.book_id !== id))
    const b = books.find((x) => x.id === id)
    if (b && q > b.stock_qty) return setMsg(`Only ${b.stock_qty} of "${b.title}" in stock.`)
    setCart((c) => c.map((i) => i.book_id === id ? { ...i, qty: q } : i))
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg(''); setOk('')
    if (!customerId) return setToast('Select a customer first')
    if (cart.length === 0) return setToast('Add to cart — pick a book and tap “+ Add to cart”')
    const payload = {
      p_customer_id: customerId,
      p_items: cart.map((i) => ({ book_id: i.book_id, qty: i.qty, unit_price: i.unit_price })),
      p_amount_paid: paidNum
    }
    const meta = {
      customerName: customer?.name || '',
      itemCount: cart.length,
      items: cart.map((i) => `${i.qty}× ${i.title}`).join(', '),
      total: subtotal,
      paid: paidNum
    }
    if (!navigator.onLine) {
      enqueue({ type: 'cart_sale', payload, meta })
      setOk(`Offline — cart of ${cart.length} book${cart.length > 1 ? 's' : ''} (₦${subtotal.toLocaleString()}) queued, prices locked in. Will sync when back online.`)
      setCart([]); setCustomerId(''); setPaid('')
      return
    }
    const { data: groupId, error } = await supabase.rpc('process_cart_sale', payload)
    if (error) setMsg(error.message)
    else {
      const parts = []
      if (creditUsed > 0) parts.push(`₦${creditUsed.toLocaleString()} credit applied`)
      if (creditToOldDebt > 0) parts.push(`₦${creditToOldDebt.toLocaleString()} cleared old debt`)
      if (newCredit > 0) parts.push(`₦${newCredit.toLocaleString()} saved as credit`)
      if (totalOwedAfter > 0) parts.push(`customer now owes ₦${totalOwedAfter.toLocaleString()}`)
      setOk(`Sale recorded (${cart.length} book${cart.length > 1 ? 's' : ''}).${parts.length ? ' ' + parts.join(' · ') + '.' : ' Fully paid.'}`)
      // Build the invoice from the rows the RPC just created for this sale group.
      let inv
      if (groupId) {
        const { data: rows } = await supabase.from('sales')
          .select('qty, unit_price, total, amount_paid, balance_due, books(title)')
          .eq('sale_group', groupId)
        if (rows && rows.length) {
          inv = buildInvoice({
            invoiceNo: `INV-${String(groupId).slice(0, 8).toUpperCase()}`,
            rows,
            customer,
            cashPaid: paidNum,
            creditUsed,
          })
        }
      }
      if (!inv) {
        inv = buildInvoice({
          invoiceNo: `INV-${Date.now().toString(36).toUpperCase()}`,
          rows: cart.map((i) => ({ title: i.title, qty: i.qty, unit_price: i.unit_price, total: i.qty * i.unit_price, amount_paid: 0, balance_due: 0 })),
          customer,
          cashPaid: paidNum,
          creditUsed,
        })
      }
      setCart([]); setCustomerId(''); setPaid('')
      setInvoice(inv)
      load()
    }
  }

  const todayTotal = today.reduce((s, x) => s + Number(x.total), 0)

  // Group today's rows by sale_group so a cart checkout shows as one line
  const groupedToday = []
  const seen = new Map()
  for (const s of today) {
    if (s.sale_group && seen.has(s.sale_group)) {
      seen.get(s.sale_group).items.push(s)
    } else if (s.sale_group) {
      const g = { group: s.sale_group, customer: s.customers?.name, items: [s], at: s.sold_at }
      seen.set(s.sale_group, g)
      groupedToday.push(g)
    } else {
      groupedToday.push({ single: s })
    }
  }

  const customerOptions = customers.map((c) => {
    const bal = balances[c.id] || 0
    const cr = Number(c.credit_balance || 0)
    const status = bal > 0 ? `owes ₦${bal.toLocaleString()}` : cr > 0 ? `₦${cr.toLocaleString()} credit` : 'settled'
    return {
      value: c.id,
      label: c.name,
      sub: [c.phone, status].filter(Boolean).join(' · '),
      keywords: c.phone || ''
    }
  })

  const bookOptions = books.map((b) => {
    const left = b.stock_qty - inCartQty(b.id)
    return {
      value: b.id,
      label: b.title,
      sub: `₦${Number(b.sale_price).toLocaleString()} · ${left} left${b.author ? ` · ${b.author}` : ''}`,
      keywords: `${b.author || ''} ${b.isbn || ''}`,
      disabled: left < 1
    }
  })

  return (
    <div className="space-y-3 lg:max-w-2xl">
      <h1 className="text-lg font-bold">New Sale</h1>
      {!online && (
        <p className="text-sm bg-slate-200 rounded-xl px-3 py-2">
          📴 Offline — sales will queue{pendingCount > 0 && ` (${pendingCount} pending)`}.
        </p>
      )}
      {online && pendingCount > 0 && (
        <button onClick={sync} disabled={syncing}
          className="text-sm bg-amber-100 text-amber-800 rounded-xl px-3 py-2 w-full disabled:opacity-60">
          {syncing ? '⏳ Syncing…' : `⏳ ${pendingCount} queued sale${pendingCount > 1 ? 's' : ''} — tap to sync now`}
        </button>
      )}

      {pending.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold text-sm">Queued (not yet synced)</h2>
          {pending.map((op) => (
            <div key={op.queuedAt} className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm flex justify-between items-center">
              <div>
                <p>{op.meta?.items || `${op.meta?.qty}× ${op.meta?.bookTitle}`} → {op.meta?.customerName}</p>
                <p className="text-xs text-slate-500">
                  ₦{Number(op.meta?.total || 0).toLocaleString()} · queued {new Date(op.queuedAt).toLocaleString()}
                </p>
              </div>
              <button onClick={() => removeOp(op.queuedAt)} className="text-xs text-red-600 border rounded-lg px-2 py-1 ml-2 shrink-0">
                Discard
              </button>
            </div>
          ))}
        </div>
      )}

      {failed.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold text-sm text-red-700">Couldn't sync — needs attention</h2>
          {failed.map((op) => (
            <div key={op.queuedAt} className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm">
              <p>{op.meta?.items || `${op.meta?.qty}× ${op.meta?.bookTitle}`} → {op.meta?.customerName}</p>
              <p className="text-xs text-red-600 mt-1">{op.error}</p>
              <div className="flex gap-2 mt-2">
                <button onClick={sync} disabled={syncing} className="text-xs bg-white border rounded-lg px-3 py-1.5 disabled:opacity-60">
                  Retry
                </button>
                <button onClick={() => removeOp(op.queuedAt)} className="text-xs border rounded-lg px-3 py-1.5 text-red-600">
                  Discard
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {msg && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{msg}</p>}
      {ok && <p className="text-sm text-green-700 bg-green-50 rounded-xl px-3 py-2">{ok}</p>}

      <form onSubmit={submit} className="bg-white rounded-2xl p-4 shadow space-y-3">
        <SearchSelect
          placeholder="— Select customer —"
          searchPlaceholder="Search name or phone…"
          emptyText="No customer matches"
          value={customerId}
          onChange={setCustomerId}
          options={customerOptions}
        />

        {customer && (
          <div className="text-sm rounded-xl px-3 py-2 bg-slate-50">
            {credit > 0 && <p className="text-green-700 font-semibold">💳 Has ₦{credit.toLocaleString()} credit</p>}
            {oldBalance > 0 && <p className="text-red-600 font-semibold">⚠️ Owes ₦{oldBalance.toLocaleString()} from before</p>}
            {credit === 0 && oldBalance === 0 && <p className="text-slate-500">No balance, no credit</p>}
          </div>
        )}

        <SearchSelect
          placeholder="— Select book —"
          searchPlaceholder="Search title, author or ISBN…"
          emptyText="No book matches"
          value={bookId}
          onChange={setBookId}
          options={bookOptions}
        />

        <div className="flex gap-2">
          <NumberInput className="w-20 border rounded-xl p-3" decimals={false}
            value={qty} onChange={(v) => setQty(v)} />
          <button type="button" onClick={addToCart} disabled={!bookId}
            className="flex-1 bg-slate-100 rounded-xl p-3 font-semibold disabled:opacity-50">
            + Add to cart
          </button>
        </div>

        {cart.length > 0 && (
          <div className="space-y-2 border-t pt-3">
            <h2 className="font-semibold text-sm">Cart ({cart.length})</h2>
            {cart.map((i) => (
              <div key={i.book_id} className="flex items-center gap-2 text-sm">
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{i.title}</p>
                  <p className="text-xs text-slate-500">₦{i.unit_price.toLocaleString()} each</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => setItemQty(i.book_id, i.qty - 1)}
                    className="w-8 h-8 border rounded-lg font-bold">−</button>
                  <span className="w-8 text-center font-semibold">{i.qty}</span>
                  <button type="button" onClick={() => setItemQty(i.book_id, i.qty + 1)}
                    className="w-8 h-8 border rounded-lg font-bold">+</button>
                </div>
                <p className="w-20 text-right font-semibold shrink-0">₦{(i.qty * i.unit_price).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}

        {subtotal > 0 && (
          <div className="text-sm space-y-1 bg-slate-50 rounded-xl px-3 py-2">
            <p>Subtotal ({cart.reduce((s, i) => s + i.qty, 0)} items): <b>₦{subtotal.toLocaleString()}</b></p>
            {creditUsed > 0 && <p className="text-green-700">Credit applied: −₦{creditUsed.toLocaleString()}</p>}
            {afterCredit !== subtotal && <p>To pay now: <b>₦{afterCredit.toLocaleString()}</b></p>}
            {creditToOldDebt > 0 && (
              <p className="text-green-700">Applied to old debt: −₦{creditToOldDebt.toLocaleString()}</p>
            )}
            {newCredit > 0 && (
              <p className="text-green-700">₦{newCredit.toLocaleString()} will be saved as credit</p>
            )}
            {newDue > 0 && <p className="text-red-600">New balance: ₦{newDue.toLocaleString()}</p>}
            {totalOwedAfter > 0 && <p className="text-red-600 font-semibold">Total owed after: ₦{totalOwedAfter.toLocaleString()}</p>}
            {newDue === 0 && totalOwedAfter === 0 && <p className="text-green-600">Fully paid ✓</p>}
          </div>
        )}

        <label className="text-sm block">Amount paid
          <NumberInput className="w-full border rounded-xl p-3 mt-1"
            value={paid} onChange={(v) => setPaid(v)} placeholder={afterCredit ? String(afterCredit) : '0'} />
        </label>

        <button className="w-full bg-[#1e3a5f] text-white rounded-xl p-3 font-semibold" type="submit">
          Record sale{cart.length > 0 && ` — ₦${subtotal.toLocaleString()}`}
        </button>
      </form>

      <h2 className="font-semibold text-sm pt-2">Today's sales (₦{todayTotal.toLocaleString()})</h2>
      <div className="space-y-2">
        {groupedToday.map((g, idx) => {
          if (g.single) {
            const s = g.single
            return (
              <div key={s.id} className="bg-white rounded-xl p-3 shadow text-sm">
                <p>{s.qty}× {s.books?.title} → {s.customers?.name}</p>
                <p className="text-xs text-slate-500">
                  ₦{Number(s.total).toLocaleString()} · paid ₦{Number(s.amount_paid).toLocaleString()}
                  {Number(s.balance_due) > 0 && <span className="text-red-600"> · owes ₦{Number(s.balance_due).toLocaleString()}</span>}
                </p>
                <button type="button" onClick={() => setInvoice(buildInvoice({
                  invoiceNo: `INV-${String(s.id).slice(0, 8).toUpperCase()}`,
                  rows: [s],
                  customer: customers.find((c) => c.id === s.customer_id) || (s.customers ? { name: s.customers.name } : null),
                  cashPaid: Number(s.amount_paid),
                  creditUsed: 0,
                }))}
                  className="mt-1 text-xs font-semibold text-[#1e3a5f] underline">
                  View invoice
                </button>
              </div>
            )
          }
          const gTotal = g.items.reduce((s, x) => s + Number(x.total), 0)
          const gPaid = g.items.reduce((s, x) => s + Number(x.amount_paid), 0)
          const gDue = g.items.reduce((s, x) => s + Number(x.balance_due), 0)
          return (
            <div key={g.group || idx} className="bg-white rounded-xl p-3 shadow text-sm">
              <p>{g.items.map((x) => `${x.qty}× ${x.books?.title}`).join(', ')} → {g.customer}</p>
              <p className="text-xs text-slate-500">
                ₦{gTotal.toLocaleString()} · paid ₦{gPaid.toLocaleString()}
                {gDue > 0 && <span className="text-red-600"> · owes ₦{gDue.toLocaleString()}</span>}
              </p>
              {g.group && (
                <button type="button" onClick={() => setInvoice(buildInvoice({
                  invoiceNo: `INV-${String(g.group).slice(0, 8).toUpperCase()}`,
                  rows: g.items,
                  customer: customers.find((c) => c.id === g.items[0]?.customer_id) || (g.customer ? { name: g.customer } : null),
                  cashPaid: gPaid,
                  creditUsed: 0,
                }))}
                  className="mt-1 text-xs font-semibold text-[#1e3a5f] underline">
                  View invoice
                </button>
              )}
            </div>
          )
        })}
        {today.length === 0 && <p className="text-sm text-slate-500 text-center py-4">No sales today yet.</p>}
      </div>

      <Toast message={toast} onClose={() => setToast('')} />
      <InvoiceModal invoice={invoice} onClose={() => setInvoice(null)} />
    </div>
  )
}
