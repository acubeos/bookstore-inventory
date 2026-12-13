import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Skeleton } from './Skeleton'

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true
}

const HomeIcon = () => (
  <svg {...iconProps}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5.5 9.5V20h13V9.5" />
    <path d="M9.5 20v-5.5h5V20" />
  </svg>
)

const BooksIcon = () => (
  <svg {...iconProps}>
    <path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H10v18H5.5A1.5 1.5 0 0 1 4 19.5z" />
    <path d="M10 3h4.5A1.5 1.5 0 0 1 16 4.5v15a1.5 1.5 0 0 1-1.5 1.5H10" />
    <path d="M18 5.5 20.5 19" />
  </svg>
)

const CustomersIcon = () => (
  <svg {...iconProps}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 20c0-3 2.5-5.2 5.5-5.2s5.5 2.2 5.5 5.2" />
    <path d="M16.5 5.4a3.2 3.2 0 0 1 0 5.2" />
    <path d="M18 14.9c1.6.7 2.7 2.2 2.7 4.1" />
  </svg>
)

const SellIcon = () => (
  <svg {...iconProps}>
    <path d="M3 4h2.2l2.3 10.2A1.6 1.6 0 0 0 9.1 15.5h8.2a1.6 1.6 0 0 0 1.6-1.3L20.5 7H6" />
    <circle cx="9.5" cy="19" r="1.4" />
    <circle cx="17.5" cy="19" r="1.4" />
  </svg>
)

const LogIcon = () => (
  <svg {...iconProps}>
    <path d="M4 6h16" />
    <path d="M4 12h16" />
    <path d="M4 18h10" />
  </svg>
)

const NAV = [
  { to: '/', label: 'Home', Icon: HomeIcon },
  { to: '/books', label: 'Books', Icon: BooksIcon },
  { to: '/customers', label: 'Customers', Icon: CustomersIcon },
  { to: '/sell', label: 'Sell', Icon: SellIcon },
  { to: '/activity', label: 'Log', Icon: LogIcon }
]

const navItem = ({ isActive }) =>
  `flex-1 flex flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-[10px] font-medium transition-colors ${
    isActive ? 'text-[#1e3a5f]' : 'text-slate-400'
  }`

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
        className="fixed bottom-0 inset-x-0 z-40 max-w-md mx-auto bg-white border-t border-slate-200 flex"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {NAV.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={navItem}>
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-[#1e3a5f]/10' : ''
                  }`}
                >
                  <Icon />
                </span>
                <span className={isActive ? 'font-semibold' : ''}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
