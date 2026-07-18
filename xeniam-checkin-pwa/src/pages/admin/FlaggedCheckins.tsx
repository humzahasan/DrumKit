import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { VisitRow } from './useTodaysVisits'

export default function FlaggedCheckins() {
  const [visits, setVisits] = useState<VisitRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase
      .from('visits')
      .select('*, outlets(name, lat, lng, area), profiles(name)')
      .eq('flagged', true)
      .order('created_at', { ascending: false })
      .limit(200)
      .then(({ data }) => {
        setVisits((data as VisitRow[]) ?? [])
        setLoading(false)
      })
  }, [])

  return (
    <div className="p-4">
      <h1 className="mb-1 text-lg font-semibold text-slate-900">Flagged Check-Ins</h1>
      <p className="mb-3 text-sm text-slate-500">More than 200m from the outlet's registered pin.</p>
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      <ul className="space-y-2">
        {visits.map((v) => (
          <li key={v.id} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <div className="flex items-center justify-between">
              <p className="font-medium text-slate-900">{v.profiles?.name}</p>
              <span className="text-xs font-semibold text-amber-700">{Math.round(v.distance_m ?? 0)}m off</span>
            </div>
            <p className="text-sm text-slate-600">{v.outlets?.name}</p>
            <p className="text-xs text-slate-500">
              {new Date(v.created_at).toLocaleString()} · accuracy ±{Math.round(v.accuracy_m)}m
            </p>
          </li>
        ))}
        {!loading && visits.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-400">No flagged check-ins.</p>
        )}
      </ul>
    </div>
  )
}
