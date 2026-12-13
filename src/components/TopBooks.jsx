import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const BAR = '#1e3a5f'
const naira = (n) => `₦${Math.round(n).toLocaleString()}`

export default function TopBooks() {
  const [rows, setRows] = useState(null)
  const [active, setActive] = useState(null)

  useEffect(() => {
    let cancelled = false
    supabase.rpc('top_selling_books', { p_limit: 10 }).then(({ data, error }) => {
      if (cancelled) return
      setRows(error ? [] : data || [])
    })
    return () => { cancelled = true }
  }, [])

  const max = rows && rows.length ? Math.max(...rows.map((r) => Number(r.qty)), 1) : 1
  const totalQty = rows ? rows.reduce((s, r) => s + Number(r.qty), 0) : 0

  return (
    <div className="bg-white rounded-2xl p-4 shadow">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs text-slate-500">Top selling books</p>
        <p className="text-[11px] text-slate-400">by copies sold</p>
      </div>

      {!rows ? (
        <div className="mt-3 space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-6 animate-pulse rounded bg-slate-100" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-3 py-8 text-center text-xs text-slate-400">No sales yet</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((r, i) => {
            const qty = Number(r.qty)
            const share = totalQty ? Math.round((qty / totalQty) * 100) : 0
            const open = active === i
            return (
              <li key={r.book_id}>
                <button
                  onClick={() => setActive(open ? null : i)}
                  aria-label={`${r.title}: ${qty} sold, ${share}% of top 10`}
                  className="w-full text-left"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[11px] text-slate-700">
                      <span className="mr-1 text-slate-400">{i + 1}.</span>
                      {r.title}
                    </span>
                    <span className="shrink-0 text-[11px] font-semibold text-slate-800">{qty}</span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded-[4px] bg-slate-100">
                    <div
                      className="h-2 rounded-[4px] transition-opacity"
                      style={{
                        width: `${Math.max((qty / max) * 100, 2)}%`,
                        backgroundColor: BAR,
                        opacity: active == null || open ? 1 : 0.45
                      }}
                    />
                  </div>
                  {open && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      {share}% of top 10 · {naira(r.revenue)} revenue
                      {r.author ? ` · ${r.author}` : ''}
                    </p>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
