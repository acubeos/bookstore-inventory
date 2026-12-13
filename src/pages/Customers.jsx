import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useOfflineQueue } from '../lib/offlineQueue'
import { useAuth } from '../auth/AuthContext'
import NumberInput from '../components/NumberInput'
import { SkeletonStatCards, SkeletonList, SkeletonSearch } from '../components/Skeleton'
import Pager, { PAGE_SIZE, SearchInput, escParam } from '../components/Pager'

const empty = { name: '', phone: '', address: '', notes: '' }

export default function Customers() {
  const { isManager, user } = useAuth()
  const [customers, setCustomers] = useState([])
  const [balances, setBalances] = useState({})
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(empty)
  const [editing, setEditing] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [selected, setSelected] = useState(null)
  const [history, setHistory] = useState([])
const [historyLoading, setHistoryLoading] = useState(false)
  const [payAmount, setPayAmount] = useState('')
  const [msg, setMsg] = useState('')
const [loading, setLoading] = useState(true)
const [sortBy, setSortBy] = useState('name')
const [page, setPage] = useState(0)
const [total, setTotal] = useState(0)
const [printRows, setPrintRows] = useState([])
const [printing, setPrinting] = useState(false)

  const load = async (p = page, q = search, sb = sortBy) => {
    const term = escParam(q.trim())
let query = supabase.from('customers').select('*', { count: 'exact' })
if (term) query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%`)
query = query.order('name')
const { data, count, error } = await query.range(p * PAGE_SIZE, p * PAGE_SIZE + PAGE_SIZE - 1)
if (error) setMsg(error.message)
const rows = data || []
setTotal(count || 0)
const dataOut = rows
    if (data) {
      setCustomers(dataOut)
      const { data: bal } = await supabase.from('customer_balances').select('*')
      if (bal) setBalances(Object.fromEntries(bal.map((b) => [b.customer_id, Number(b.balance)])))
}
setLoading(false)
  }

  const { online, pendingCount, pending, failed, syncing, enqueue, sync, removeOp } = useOfflineQueue(load)

  useEffect(() => {
    load()
    const ch = supabase.channel('customers-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sales' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, load)
      .subscribe()
    return () => supabase.removeChannel(ch)
  }, [page])

useEffect(() => {
setPage(0)
const t = setTimeout(() => load(0, search, sortBy), 400)
return () => clearTimeout(t)
}, [search, sortBy])

const pageCount = Math.ceil(total / PAGE_SIZE)

  const openDetail = async (c) => {
    setSelected(c)
    setHistory([])
    setHistoryLoading(true)
    try {
      const [sRes, pRes] = await Promise.all([
        supabase.from('sales').select('*, books(title)').eq('customer_id', c.id).order('sold_at', { ascending: false }),
        supabase.from('payments').select('*').eq('customer_id', c.id).order('recorded_at', { ascending: false })
      ])
      const merged = [...(sRes.data || []).map((x) => ({ ...x, kind: 'sale' })), ...(pRes.data || []).map((x) => ({ ...x, kind: 'payment' }))]
      merged.sort((a, b) => new Date(b.sold_at || b.recorded_at) - new Date(a.sold_at || a.recorded_at))
      setHistory(merged)
      if (sRes.error) setMsg(sRes.error.message)
      else if (pRes.error) setMsg(pRes.error.message)
    } finally {
      setHistoryLoading(false)
    }
  }

  const save = async (e) => {
    e.preventDefault()
    setMsg('')
    const row = { name: form.name.trim(), phone: form.phone.trim(), address: form.address.trim(), notes: form.notes.trim() }
    const { error } = editing
      ? await supabase.from('customers').update(row).eq('id', editing)
      : await supabase.from('customers').insert(row)
    if (error) setMsg(error.message)
    else {
      setShowForm(false)
      if (editing && selected?.id === editing) setSelected({ ...selected, ...row })
      setEditing(null)
      load()
    }
  }

  const recordPayment = async (e) => {
    e.preventDefault()
    const amount = Number(payAmount)
    if (!amount || amount <= 0) return
    const bal = balances[selected.id] || 0
    // Never record more than they owe — no credit is banked.
    const applied = Math.min(amount, Math.max(0, bal))
    if (applied <= 0) { setPayAmount(''); return }
    const payload = { customer_id: selected.id, amount: applied, recorded_by: user.id }
    if (!navigator.onLine) {
      enqueue({ type: 'payment', payload, meta: { customerName: selected.name, amount: applied } })
      setPayAmount('')
      return
    }
    const { error } = await supabase.from('payments').insert(payload)
    if (!error) { setPayAmount(''); load(); openDetail({ ...selected }) }
  }

  const filtered = sortBy === 'balance' ? [...customers].sort((a, b) => (balances[b.id] || 0) - (balances[a.id] || 0)) : customers
  const totalOwed = Object.values(balances).reduce((s, b) => s + Math.max(0, b), 0)

 const printDebtors = async () => {
  setPrinting(true)
  setMsg('')
  try {
   const term = escParam(search.trim())
   let q = supabase.from('customers').select('id,name,phone,address,credit_balance')
   if (term) q = q.or(`name.ilike.%${term}%,phone.ilike.%${term}%`)
   const { data: all, error: cErr } = await q.order('name')
   if (cErr) { setMsg(cErr.message); return }
   const { data: bal, error: bErr } = await supabase.from('customer_balances').select('*')
   if (bErr) { setMsg(bErr.message); return }
   const balMap = Object.fromEntries((bal || []).map((b) => [b.customer_id, Number(b.balance)]))
   const rows = (all || []).map((c) => ({ ...c, balance: balMap[c.id] || 0 })).filter((c) => c.balance > 0).sort((a, b) => b.balance - a.balance)
   setPrintRows(rows)
   setTimeout(() => window.print(), 50)
  } finally { setPrinting(false) }
 }

 useEffect(() => {
  const clear = () => setPrintRows([])
  window.addEventListener('afterprint', clear)
  return () => window.removeEventListener('afterprint', clear)
 }, [])

 const printTotal = printRows.reduce((s, c) => s + c.balance, 0)
 const printArea = (
  <div className="print-area">
   <h1>Outstanding Customer Balances</h1>
   <p className="meta">Printed {new Date().toLocaleString()}{search.trim() ? ` · Search: "${search.trim()}"` : ''}</p>
   <table>
    <thead><tr><th>#</th><th>Customer</th><th>Phone</th><th>Address</th><th className="num">Outstanding (NGN)</th></tr></thead>
    <tbody>
     {printRows.map((c, i) => (
      <tr key={c.id}><td>{i + 1}</td><td>{c.name}</td><td>{c.phone || '-'}</td><td>{c.address || '-'}</td><td className="num">{c.balance.toLocaleString()}</td></tr>
     ))}
     {printRows.length === 0 && <tr><td colSpan="5">No customers with outstanding balances.</td></tr>}
    </tbody>
   </table>
   <p className="total">Total outstanding: NGN {printTotal.toLocaleString()} ({printRows.length} customer{printRows.length === 1 ? '' : 's'})</p>
  </div>
 )

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">Customers</h1>
        </div>
        <SkeletonStatCards count={1} />
        <SkeletonSearch />
        <SkeletonList rows={5} lines={2} />
      </div>
    )
  }

  // Rendered in both the list and detail views so Edit works from either.
  const customerSheet = showForm && (
    <div className="sheet-backdrop" onClick={() => setShowForm(false)}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="sheet-panel">
        <h2 className="font-bold">{editing ? 'Edit customer' : 'Add customer'}</h2>
        <input className="w-full border rounded-xl p-3" placeholder="Name *" required
          value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="w-full border rounded-xl p-3" placeholder="Phone"
          value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input className="w-full border rounded-xl p-3" placeholder="Address"
          value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <textarea className="w-full border rounded-xl p-3" placeholder="Notes"
          value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <div className="sheet-actions">
          <button className="w-full bg-[#1e3a5f] text-white rounded-xl p-3 font-semibold" type="submit">
            {editing ? 'Save changes' : 'Add customer'}
          </button>
        </div>
      </form>
    </div>
  )

  if (selected) {
    const bal = balances[selected.id] || 0
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <button onClick={() => setSelected(null)} className="text-sm text-[#1e3a5f] font-semibold">← Back</button>
          {isManager && (
            <button
              onClick={() => {
                setForm({ name: selected.name || '', phone: selected.phone || '', address: selected.address || '', notes: selected.notes || '' })
                setEditing(selected.id)
                setShowForm(true)
              }}
              className="text-sm border rounded-lg px-3 py-1.5 font-semibold"
            >
              Edit details
            </button>
          )}
        </div>
        <h1 className="text-lg font-bold">{selected.name}</h1>
        <p className="text-sm text-slate-500">{selected.phone}{selected.address ? ` · ${selected.address}` : ''}</p>
        {selected.notes && <p className="text-sm text-slate-500 italic">{selected.notes}</p>}
        {msg && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2">{msg}</p>}
        <div className={`rounded-2xl p-4 shadow ${bal > 0 ? 'bg-red-50' : 'bg-green-50'}`}>
          <p className="text-xs text-slate-500">Outstanding balance</p>
          <p className={`text-2xl font-bold ${bal > 0 ? 'text-red-700' : 'text-green-700'}`}>₦{bal.toLocaleString()}</p>
          {Number(selected.credit_balance || 0) > 0 && (
            <p className="text-sm text-green-700 mt-1">💳 Credit: ₦{Number(selected.credit_balance).toLocaleString()}</p>
          )}
        </div>
        {!online && <p className="text-sm bg-slate-200 rounded-xl px-3 py-2">📴 Offline — payments will queue.</p>}
        {online && pendingCount > 0 && (
          <button onClick={sync} disabled={syncing}
            className="text-sm bg-amber-100 text-amber-800 rounded-xl px-3 py-2 w-full disabled:opacity-60">
            {syncing ? '⏳ Syncing…' : `⏳ ${pendingCount} queued — tap to sync now`}
          </button>
        )}
        {pending.filter((op) => op.type === 'payment' && op.payload.customer_id === selected.id).map((op) => (
          <div key={op.queuedAt} className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm flex justify-between items-center">
            <p>Queued payment: ₦{Number(op.meta?.amount || 0).toLocaleString()} · {new Date(op.queuedAt).toLocaleString()}</p>
            <button onClick={() => removeOp(op.queuedAt)} className="text-xs text-red-600 border rounded-lg px-2 py-1 ml-2 shrink-0">Discard</button>
          </div>
        ))}
        {failed.filter((op) => op.type === 'payment' && op.payload.customer_id === selected.id).map((op) => (
          <div key={op.queuedAt} className="bg-red-50 border border-red-200 rounded-xl p-3 text-sm">
            <p>Payment ₦{Number(op.meta?.amount || 0).toLocaleString()} failed: {op.error}</p>
            <div className="flex gap-2 mt-2">
              <button onClick={sync} disabled={syncing} className="text-xs bg-white border rounded-lg px-3 py-1.5 disabled:opacity-60">Retry</button>
              <button onClick={() => removeOp(op.queuedAt)} className="text-xs border rounded-lg px-3 py-1.5 text-red-600">Discard</button>
            </div>
          </div>
        ))}
        <form onSubmit={recordPayment} className="flex gap-2">
          <NumberInput className="flex-1 border rounded-xl p-3 bg-white"
            placeholder="Record payment…" value={payAmount} onChange={(v) => setPayAmount(v)} />
          <button className="bg-[#1e3a5f] text-white rounded-xl px-4 font-semibold" type="submit">Add</button>
        </form>
        <h2 className="font-semibold text-sm">History</h2>
        {historyLoading ? (
          <SkeletonList rows={4} lines={2} />
        ) : (
        <div className="space-y-2">
          {history.map((h) => (
            <div key={h.kind + h.id} className="bg-white rounded-xl p-3 shadow text-sm">
              {h.kind === 'sale' ? (
                <p>{h.qty}× {h.books?.title || 'Book'} — ₦{Number(h.total).toLocaleString()}
                  <span className="text-slate-500"> (paid ₦{Number(h.amount_paid).toLocaleString()})</span></p>
              ) : (
                <p className="text-green-700">Payment received: ₦{Number(h.amount).toLocaleString()}</p>
              )}
              <p className="text-xs text-slate-400">{new Date(h.sold_at || h.recorded_at).toLocaleString()}</p>
            </div>
          ))}
          {history.length === 0 && <p className="text-sm text-slate-500">No transactions yet.</p>}
        </div>
        )}
        {customerSheet}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">Customers</h1>
        <div className="flex gap-2">
          <button onClick={printDebtors} disabled={printing} className="bg-white border border-[#1e3a5f] text-[#1e3a5f] text-sm font-semibold rounded-xl px-4 py-2 disabled:opacity-60">Print debtors</button>
          <button onClick={() => { setForm(empty); setEditing(null); setShowForm(true) }} className="bg-[#1e3a5f] text-white text-sm font-semibold rounded-xl px-4 py-2">+ Add</button>
        </div>
        {printArea}
      </div>
      <div className="bg-white rounded-2xl p-3 shadow">
        <p className="text-xs text-slate-500">Total owed by all customers</p>
        <p className="text-xl font-bold">₦{totalOwed.toLocaleString()}</p>
      </div>
      <input className="w-full border rounded-xl p-3 bg-white" placeholder="🔍 Search name or phone…"
        value={search} onChange={(e) => setSearch(e.target.value)} />

<div className="flex gap-2 text-sm items-center">
<span className="text-slate-500">Sort:</span>
<button type="button" onClick={() => setSortBy('name')}
className={`px-3 py-1.5 rounded-lg border font-medium ${sortBy === 'name' ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]' : 'bg-white'}`}>
Name A–Z
</button>
<button type="button" onClick={() => setSortBy('balance')}
className={`px-3 py-1.5 rounded-lg border font-medium ${sortBy === 'balance' ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]' : 'bg-white'}`}>
Balance (high → low)
</button>
</div>
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <div className="grid gap-2 lg:grid-cols-2 xl:grid-cols-3">
        {filtered.map((c) => {
          const bal = balances[c.id] || 0
          return (
            <button key={c.id} onClick={() => openDetail(c)}
              className="w-full text-left bg-white rounded-2xl p-3 shadow flex justify-between items-center">
              <div>
                <p className="font-semibold">{c.name}</p>
                <p className="text-xs text-slate-500">{c.phone}</p>
              </div>
              <span className={`text-sm font-bold ${bal > 0 ? 'text-red-600' : 'text-green-600'}`}>
                {bal > 0 ? `owes ₦${bal.toLocaleString()}` : Number(c.credit_balance || 0) > 0 ? `₦${Number(c.credit_balance).toLocaleString()} credit` : 'settled'}
              </span>
            </button>
          )
        })}
        {filtered.length === 0 && <p className="text-sm text-slate-500 text-center py-6">No customers yet.</p>}
<Pager page={page} pageCount={pageCount} total={total} onPage={(p) => { setPage(p); window.scrollTo({ top: 0 }) }} />
      </div>

      {customerSheet}
    </div>
  )
}
