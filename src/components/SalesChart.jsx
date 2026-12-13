import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'

const PERIODS = [
  { key: 'day', label: 'Day', limit: 14 },
  { key: 'week', label: 'Week', limit: 12 },
  { key: 'month', label: 'Month', limit: 12 },
  { key: 'year', label: 'Year', limit: 5 }
]

const BAR = '#1e3a5f'

function bucketStarts(period, limit) {
  const now = new Date()
  const out = []
  if (period === 'day') {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    for (let i = limit - 1; i >= 0; i--) {
      const x = new Date(d)
      x.setDate(d.getDate() - i)
      out.push(x)
    }
  } else if (period === 'week') {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
    for (let i = limit - 1; i >= 0; i--) {
      const x = new Date(d)
      x.setDate(d.getDate() - i * 7)
      out.push(x)
    }
  } else if (period === 'month') {
    for (let i = limit - 1; i >= 0; i--) out.push(new Date(now.getFullYear(), now.getMonth() - i, 1))
  } else {
    for (let i = limit - 1; i >= 0; i--) out.push(new Date(now.getFullYear() - i, 0, 1))
  }
  return out
}

function keyOf(d, period) {
  const y = d.getFullYear()
  const m = d.getMonth()
  const day = d.getDate()
  if (period === 'year') return String(y)
  if (period === 'month') return `${y}-${m}`
  return `${y}-${m}-${day}`
}

function labelOf(d, period) {
  if (period === 'year') return String(d.getFullYear())
  if (period === 'month') return d.toLocaleDateString(undefined, { month: 'short' })
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function fullLabelOf(d, period) {
  if (period === 'year') return String(d.getFullYear())
  if (period === 'month') return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  if (period === 'week') return `Week of ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
}

const naira = (n) => `₦${Math.round(n).toLocaleString()}`

export default function SalesChart() {
  const [period, setPeriod] = useState('day')
  const [rows, setRows] = useState(null)
  const [active, setActive] = useState(null)
  const [showTable, setShowTable] = useState(false)

  const limit = PERIODS.find((p) => p.key === period).limit

  useEffect(() => {
    let cancelled = false
    setRows(null)
    setActive(null)
    supabase.rpc('sales_totals', { p_period: period, p_limit: limit }).then(({ data, error }) => {
      if (cancelled) return
      setRows(error ? [] : data || [])
    })
    return () => { cancelled = true }
  }, [period, limit])

  const bars = useMemo(() => {
    if (!rows) return null
    const totals = new Map()
    for (const r of rows) {
      const d = new Date(r.bucket)
      totals.set(keyOf(d, period), Number(r.total) || 0)
    }
    return bucketStarts(period, limit).map((d) => ({
      key: keyOf(d, period),
      label: labelOf(d, period),
      full: fullLabelOf(d, period),
      value: totals.get(keyOf(d, period)) || 0
    }))
  }, [rows, period, limit])

  const max = bars ? Math.max(...bars.map((b) => b.value), 1) : 1
  const sum = bars ? bars.reduce((s, b) => s + b.value, 0) : 0
  const peak = bars ? bars.reduce((a, b) => (b.value > a.value ? b : a), bars[0]) : null
  const labelEvery = bars && bars.length > 8 ? Math.ceil(bars.length / 6) : 1

  return (
    <div className="bg-white rounded-2xl p-4 shadow">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs text-slate-500">Total sales</p>
        <p className="text-lg font-bold">{bars ? naira(sum) : '—'}</p>
      </div>

      <div className="mt-2 flex gap-1" role="tablist" aria-label="Sales period">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            role="tab"
            aria-selected={period === p.key}
            onClick={() => setPeriod(p.key)}
            className={`flex-1 rounded-lg py-1.5 text-xs font-medium transition ${
              period === p.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {!bars ? (
        <div className="mt-3 h-40 animate-pulse rounded-lg bg-slate-100" />
      ) : sum === 0 ? (
        <p className="mt-3 flex h-40 items-center justify-center text-xs text-slate-400">
          No sales in this period
        </p>
      ) : (
        <>
          <div className="relative mt-3">
            {active != null && (
              <div className="pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2 rounded-lg bg-slate-900 px-2 py-1 text-center text-[11px] leading-tight text-white shadow">
                <span className="block text-slate-300">{bars[active].full}</span>
                <span className="font-semibold">{naira(bars[active].value)}</span>
              </div>
            )}
            <div className="flex h-40 items-end gap-[2px] border-b border-slate-200">
              {bars.map((b, i) => (
                <button
                  key={b.key}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onClick={() => setActive(active === i ? null : i)}
                  aria-label={`${b.full}: ${naira(b.value)}`}
                  className="group relative flex h-full flex-1 items-end"
                >
                  <span
                    className="w-full rounded-t-[4px] transition-opacity"
                    style={{
                      height: b.value > 0 ? `${Math.max((b.value / max) * 100, 2)}%` : '0%',
                      backgroundColor: BAR,
                      opacity: active == null || active === i ? 1 : 0.45
                    }}
                  />
                </button>
              ))}
            </div>
            <div className="mt-1 flex gap-[2px]">
              {bars.map((b, i) => (
                <span
                  key={b.key}
                  className="flex-1 truncate text-center text-[9px] text-slate-400"
                >
                  {i % labelEvery === 0 || i === bars.length - 1 ? b.label : ''}
                </span>
              ))}
            </div>
          </div>

          {peak && peak.value > 0 && (
            <p className="mt-2 text-[11px] text-slate-500">
              Best: {peak.full} — <span className="font-semibold text-slate-700">{naira(peak.value)}</span>
            </p>
          )}

          <button
            onClick={() => setShowTable((v) => !v)}
            className="mt-2 text-[11px] font-medium text-slate-500 underline"
          >
            {showTable ? 'Hide table' : 'View as table'}
          </button>

          {showTable && (
            <table className="mt-2 w-full text-[11px]">
              <thead>
                <tr className="text-slate-400">
                  <th className="text-left font-medium">Period</th>
                  <th className="text-right font-medium">Sales</th>
                </tr>
              </thead>
              <tbody>
                {bars.map((b) => (
                  <tr key={b.key} className="border-t border-slate-100">
                    <td className="py-1 text-slate-600">{b.full}</td>
                    <td className="py-1 text-right font-medium text-slate-800">{naira(b.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </div>
  )
}
