import { NavLink, Route, Routes } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import TodayTable from './TodayTable'
import MapView from './MapView'
import Stats from './Stats'
import FlaggedCheckins from './FlaggedCheckins'
import PendingOutlets from './PendingOutlets'
import RevisitDebt from './RevisitDebt'

const tabs = [
  { to: '/admin', label: 'Today', end: true },
  { to: '/admin/map', label: 'Map' },
  { to: '/admin/stats', label: 'Stats' },
  { to: '/admin/flagged', label: 'Flagged' },
  { to: '/admin/pending-outlets', label: 'Pending Outlets' },
  { to: '/admin/revisit-debt', label: 'Revisit Debt' },
]

export default function AdminDashboard() {
  const { profile, signOut } = useAuth()

  return (
    <div className="flex h-svh flex-col bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">{profile?.name}</p>
          <p className="text-xs text-slate-500">Admin Dashboard</p>
        </div>
        <button onClick={() => signOut()} className="text-sm text-slate-500 underline">
          Sign out
        </button>
      </header>

      <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `whitespace-nowrap px-3 py-2.5 text-sm font-medium ${
                isActive ? 'border-b-2 border-sky-500 text-sky-600' : 'text-slate-500'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto">
        <Routes>
          <Route index element={<TodayTable />} />
          <Route path="map" element={<MapView />} />
          <Route path="stats" element={<Stats />} />
          <Route path="flagged" element={<FlaggedCheckins />} />
          <Route path="pending-outlets" element={<PendingOutlets />} />
          <Route path="revisit-debt" element={<RevisitDebt />} />
        </Routes>
      </main>
    </div>
  )
}
