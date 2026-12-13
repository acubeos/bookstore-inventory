import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Skeleton } from './Skeleton'

const link = ({ isActive }) =>
  `flex-1 py-3 text-center text-xs font-medium ${isActive ? 'text-[#1e3a5f] font-bold' : 'text-slate-500'}`

export default function Shell({ children }) {
  const { profile, signOut } = useAuth()
  return (
    <div className="min-h-dvh flex flex-col max-w-md mx-auto bg-slate-50">
      <header className="sticky top-0 z-30 bg-[#1e3a5f] text-white px-4 py-3 flex justify-between items-center gap-2">
        <span className="font-bold shrink-0">📚 Bookstore</span>
        <div className="flex items-center gap-2 min-w-0">
          {profile ? (
            <span className="text-xs opacity-80 truncate">{profile.name} ({profile.role})</span>
          ) : (
            <Skeleton className="h-3 w-24 bg-white/30" />
          )}
          <button onClick={signOut} className="text-xs border border-white/40 rounded-lg px-2 py-1 shrink-0">
            Logout
          </button>
        </div>
      </header>

      {/* Bottom padding clears the fixed nav + iOS home indicator */}
      <main className="flex-1 p-4" style={{ paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom))' }}>
        {children}
      </main>

      <nav
        className="fixed bottom-0 inset-x-0 z-40 max-w-md mx-auto bg-white border-t flex"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <NavLink to="/" className={link}>Home</NavLink>
        <NavLink to="/books" className={link}>Books</NavLink>
        <NavLink to="/customers" className={link}>Customers</NavLink>
        <NavLink to="/sell" className={link}>Sell</NavLink>
        <NavLink to="/activity" className={link}>Log</NavLink>
      </nav>
    </div>
  )
}
