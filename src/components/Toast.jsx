import { useEffect } from 'react'

// Small transient popup that sits above the bottom nav.
export default function Toast({ message, onClose, duration = 2500 }) {
  useEffect(() => {
    if (!message) return
    const t = setTimeout(onClose, duration)
    return () => clearTimeout(t)
  }, [message, onClose, duration])

  if (!message) return null

  return (
    <div
      className="fixed inset-x-0 z-[60] flex justify-center px-4 pointer-events-none"
      style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}
      role="status"
      aria-live="polite"
    >
      <div className="toast-in bg-slate-900 text-white text-sm rounded-xl px-4 py-3 shadow-lg max-w-md">
        {message}
      </div>
    </div>
  )
}
