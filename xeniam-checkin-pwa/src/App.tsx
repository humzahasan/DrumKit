import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import Login from './pages/Login'
import CheckIn from './pages/CheckIn'
import NewOutlet from './pages/NewOutlet'
import MyVisits from './pages/MyVisits'
import SalesmanLayout from './components/SalesmanLayout'

// Leaflet + the rest of the admin dashboard are dead weight on a salesman's
// phone on a weak connection, so keep them out of the main bundle.
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))

function Gate({ children, requireRole }: { children: React.ReactNode; requireRole?: 'admin' | 'salesman' }) {
  const { session, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-slate-500">
        Loading…
      </div>
    )
  }
  if (!session || !profile) return <Navigate to="/login" replace />
  if (requireRole && profile.role !== requireRole) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/'} replace />
  }
  return <>{children}</>
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <Gate requireRole="salesman">
            <SalesmanLayout />
          </Gate>
        }
      >
        <Route index element={<CheckIn />} />
        <Route path="new-outlet" element={<NewOutlet />} />
        <Route path="my-visits" element={<MyVisits />} />
      </Route>
      <Route
        path="/admin/*"
        element={
          <Gate requireRole="admin">
            <Suspense fallback={<div className="p-6 text-slate-500">Loading admin dashboard…</div>}>
              <AdminDashboard />
            </Suspense>
          </Gate>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
