export const PAGE_SIZE = 25

export const escParam = (s) => s.replace(/[%_\,()]/g, ' ')

export function SearchInput({ value, onChange, placeholder }) {
  return (
    <input className="w-full border rounded-xl p-3 bg-white" placeholder={placeholder}
      value={value} onChange={(e) => onChange(e.target.value)} />
  )
}

export default function Pager({ page, pageCount, total, onPage }) {
  if (!total) return null
  const btn = 'min-w-[4.5rem] px-3 sm:px-4 py-2 text-sm rounded-xl border font-semibold disabled:opacity-40 bg-white shadow-sm'
  return (
    <div className="pager-bar col-span-full flex items-center justify-between gap-2 pt-2">
      <button type="button" className={btn} disabled={page <= 0}
        onClick={() => onPage(page - 1)}>‹ Prev</button>
      <span className="text-xs text-slate-500 text-center">Page {page + 1} of {Math.max(1, pageCount)} · {total} total</span>
      <button type="button" className={btn} disabled={page + 1 >= pageCount}
        onClick={() => onPage(page + 1)}>Next ›</button>
    </div>
  )
}
