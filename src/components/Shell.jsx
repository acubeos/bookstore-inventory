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

const TeamIcon = () => (
  <svg {...iconProps}>
    <path d="M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9.5" cy="7.5" r="3.5" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.9" />
    <path d="M16 4.1a3.5 3.5 0 0 1 0 6.8" />
  </svg>
)

const NAV = [
  { to: '/', label: 'Home', Icon: HomeIcon },
  { to: '/books', label: 'Books', Icon: BooksIcon },
  { to: '/customers', label: 'Customers', Icon: CustomersIcon },
  { to: '/sell', label: 'Sell', Icon: SellIcon },
  { to: '/activity', label: 'Log', Icon: LogIcon }
]

const MANAGER_NAV = [
  ...NAV,
  { to: '/team', label: 'Team', Icon: TeamIcon }
]

const navItem = ({ isActive }) =>
  `flex-1 flex flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-[10px] font-medium transition-colors ${
    isActive ? 'text-[#1e3a5f]' : 'text-slate-400'
  }`

const sideItem = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
    isActive ? 'bg-[#1e3a5f] text-white' : 'text-slate-600 hover:bg-slate-100'
  }`

export default function Shell({ children }) {
  const { profile, signOut, isManager } = useAuth()
const nav = isManager ? MANAGER_NAV : NAV
  return (
    <div className="min-h-dvh flex flex-col max-w-md lg:max-w-6xl mx-auto bg-slate-50 lg:flex-row">
      <header className="sticky top-0 z-30 bg-[#1e3a5f] text-white px-4 py-3 flex justify-between items-center gap-2 lg:hidden">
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
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:border-r lg:border-slate-200 lg:bg-white lg:sticky lg:top-0 lg:h-dvh lg:p-4 lg:gap-1">
<span className="font-bold text-[#1e3a5f] px-3 pb-3">📚 Bookstore</span>
{nav.map(({ to, label, Icon }) => (
<NavLink key={to} to={to} end={to === '/'} className={sideItem}>
<Icon />
{label}
</NavLink>
))}
<div className="mt-auto px-3 pt-4 border-t border-slate-200">
<p className="text-xs text-slate-500 truncate">{profile ? `${profile.name} (${profile.role})` : '…'}</p>
<button onClick={signOut} className="mt-2 w-full text-xs border border-slate-300 rounded-lg px-2 py-1.5 text-slate-600">
Logout
</button>
</div>
</aside>

<main className="app-main flex-1 px-4 pt-4 lg:p-8 lg:min-w-0">      
{children}
      </main>

      <nav
        className="fixed bottom-0 inset-x-0 z-40 max-w-md mx-auto bg-white border-t border-slate-200 flex lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {nav.map(({ to, label, Icon }) => (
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
