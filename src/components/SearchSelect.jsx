import { useMemo, useState } from 'react'

// Mobile-friendly searchable picker. Replaces a <select> when the list can
// get long. Options: [{ value, label, sub, disabled, keywords }]
export default function SearchSelect({
  options = [],
  value,
  onChange,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'Nothing found'
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = options.find((o) => o.value === value)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) =>
      `${o.label} ${o.sub || ''} ${o.keywords || ''}`.toLowerCase().includes(q)
    )
  }, [options, query])

  const pick = (o) => {
    if (o.disabled) return
    onChange(o.value)
    setOpen(false)
    setQuery('')
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full border rounded-xl p-3 bg-white text-left flex items-center justify-between gap-2"
      >
        <span className={`truncate ${selected ? '' : 'text-slate-400'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="text-slate-400 shrink-0">▾</span>
      </button>

      {open && (
        <div className="sheet-backdrop" onClick={() => { setOpen(false); setQuery('') }}>
          <div className="sheet-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-bold">{placeholder}</h2>
              <button type="button" onClick={() => { setOpen(false); setQuery('') }}
                className="text-sm text-slate-500">Close</button>
            </div>
            <input
              className="w-full border rounded-xl p-3"
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            <div className="space-y-1">
              {filtered.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => pick(o)}
                  disabled={o.disabled}
                  className={`w-full text-left rounded-xl p-3 border ${
                    o.value === value ? 'border-[#1e3a5f] bg-slate-50' : 'border-transparent'
                  } ${o.disabled ? 'opacity-40' : 'active:bg-slate-100'}`}
                >
                  <p className="font-medium truncate">{o.label}</p>
                  {o.sub && <p className="text-xs text-slate-500 truncate">{o.sub}</p>}
                </button>
              ))}
              {filtered.length === 0 && (
                <p className="text-sm text-slate-500 text-center py-6">{emptyText}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
