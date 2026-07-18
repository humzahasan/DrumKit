import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { ORG_NAME } from '../lib/branding'

const tabs = [
  { to: '/', label: 'Check-In', end: true },
  { to: '/my-visits', label: 'My Visits', end: true },
]

export default function SalesmanLayout() {
  const { profile, signOut } = useAuth()

  return (
    <div className="flex h-svh flex-col bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{profile?.name}</p>
          <p className="text-xs text-slate-500">{ORG_NAME}</p>
        </div>
        <button onClick={() => signOut()} className="text-sm text-slate-500 underline">
          Sign out
        </button>
      </header>

      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>

      <nav className="grid grid-cols-2 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `py-3 text-center text-sm font-medium ${isActive ? 'text-sky-600' : 'text-slate-400'}`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
