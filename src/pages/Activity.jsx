import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { SkeletonList } from '../components/Skeleton'
import Pager, { PAGE_SIZE } from '../components/Pager'

const iso = (d) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return iso(d)
}

const PRESETS = [
  { key: 'today', label: 'Today', from: () => iso(new Date()), to: () => iso(new Date()) },
  { key: '7d', label: '7 days', from: () => daysAgo(6), to: () => iso(new Date()) },
  { key: '30d', label: '30 days', from: () => daysAgo(29), to: () => iso(new Date()) },
  { key: 'all', label: 'All', from: () => '', to: () => '' }
]

export default function Activity() {
  const [log, setLog] = useState([])
  const [loading, setLoading] = useState(true)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [preset, setPreset] = useState('all')
const [page, setPage] = useState(0)
const [total, setTotal] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    const load = async () => {
      let q = supabase.from('activity_log').select('*', { count: 'exact' }).order('created_at', { ascending: false })
      if (from) q = q.gte('created_at', `${from}T00:00:00`)
      if (to) q = q.lte('created_at', `${to}T23:59:59.999`)
      const { data, count } = await q.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1)
      if (cancelled) return
      setLog(data || [])
setTotal(count || 0)
      setLoading(false)
    }

    load()
    const ch = supabase.channel('activity-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'activity_log' }, load)
      .subscribe()
    return () => { cancelled = true; supabase.removeChannel(ch) }
  }, [from, to, page])

useEffect(() => { setPage(0) }, [from, to])

const pageCount = Math.ceil(total / PAGE_SIZE)

  const applyPreset = (p) => {
    setPreset(p.key)
    setFrom(p.from())
    setTo(p.to())
  }

  const onDate = (setter) => (e) => {
    setter(e.target.value)
    setPreset('custom')
  }

  const invalid = from && to && from > to

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Activity</h1>

      <div className="bg-white rounded-2xl p-3 shadow space-y-2">
        <div className="flex gap-1">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              onClick={() => applyPreset(p)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition ${
                preset === p.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <label className="flex-1">
            <span className="block text-[10px] text-slate-500">From</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={onDate(setFrom)}
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            />
          </label>
          <label className="flex-1">
            <span className="block text-[10px] text-slate-500">To</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={onDate(setTo)}
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
            />
          </label>
        </div>
        {invalid && <p className="text-[11px] text-red-600">From is after To.</p>}
      </div>

      {loading ? (
        <SkeletonList rows={6} lines={2} />
      ) : (
        <div className="grid gap-2 lg:grid-cols-2 xl:grid-cols-3">
          {log.map((a) => (
            <div key={a.id} className="bg-white rounded-xl p-3 shadow text-sm">
              <p>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full mr-2 ${a.action === 'sale' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                  {a.action}
                </span>
                {a.detail}
              </p>
              <p className="text-xs text-slate-400 mt-1">{a.actor_name} · {new Date(a.created_at).toLocaleString()}</p>
            </div>
          ))}
          {log.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-6">
              {from || to ? 'No activity in this date range.' : 'No activity yet. Record a sale or payment to see it here.'}
            </p>
          )}
<Pager page={page} pageCount={pageCount} total={total} onPage={(p) => { setPage(p); window.scrollTo({ top: 0 }) }} />
        </div>
      )}
    </div>
  )
}
