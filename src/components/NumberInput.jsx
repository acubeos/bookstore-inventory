import { useEffect, useState } from 'react'

// Formats digits with thousands separators as the user types.
// `onChange` receives the raw (unformatted) string, so existing
// Number(value) parsing keeps working.
function format(v) {
  if (v === '' || v == null) return ''
  const s = String(v)
  const [int, dec] = s.split('.')
  const intFmt = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return dec !== undefined ? `${intFmt}.${dec}` : intFmt
}

export default function NumberInput({ value, onChange, decimals = true, className = '', ...props }) {
  const [display, setDisplay] = useState(format(value))

  useEffect(() => {
    setDisplay(format(value))
  }, [value])

  const handle = (e) => {
    const raw = e.target.value.replace(/,/g, '')
    if (!/^\d*\.?\d*$/.test(raw)) return
    if (!decimals && raw.includes('.')) return
    setDisplay(format(raw))
    onChange(raw)
  }

  return (
    <input
      {...props}
      className={className}
      value={display}
      onChange={handle}
      inputMode={decimals ? 'decimal' : 'numeric'}
      autoComplete="off"
    />
  )
}
