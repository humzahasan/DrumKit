import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Outlet, Visit } from '../lib/database.types'

type VisitWithOutlet = Visit & { outlets: Pick<Outlet, 'name' | 'area'> | null }

const OUTCOME_LABEL: Record<Visit['outcome'], string> = {
  order: 'Order',
  no_order: 'No Order',
  not_available: 'Not Available',
  revisit: 'Revisit',
}

export default function MyVisits() {
  const { profile } = useAuth()
  const [visits, setVisits] = useState<VisitWithOutlet[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile) return
    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)

    supabase
      .from('visits')
      .select('*, outlets(name, area)')
      .eq('salesman_id', profile.id)
      .gte('created_at', startOfDay.toISOString())
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setVisits((data as VisitWithOutlet[]) ?? [])
        setLoading(false)
      })
  }, [profile])

  return (
    <div className="p-4">
      <h1 className="mb-3 text-lg font-semibold text-slate-900">My Visits Today</h1>

      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      {!loading && visits.length === 0 && (
        <p className="py-8 text-center text-sm text-slate-400">No visits logged yet today.</p>
      )}

      <ul className="space-y-2">
        {visits.map((visit) => (
          <li key={visit.id} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium text-slate-900">{visit.outlets?.name ?? 'Unknown outlet'}</p>
                <p className="text-xs text-slate-500">{visit.outlets?.area}</p>
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {OUTCOME_LABEL[visit.outcome]}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
              <span>{new Date(visit.created_at).toLocaleTimeString()}</span>
              {visit.flagged && <span className="font-medium text-amber-600">Flagged · {Math.round(visit.distance_m ?? 0)}m off</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
