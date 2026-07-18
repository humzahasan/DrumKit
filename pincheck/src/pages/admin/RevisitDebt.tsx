import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { VisitRow } from './useTodaysVisits'

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

export default function RevisitDebt() {
  const [debt, setDebt] = useState<VisitRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const since = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000)
      const { data } = await supabase
        .from('visits')
        .select('*, outlets(name, lat, lng, area), profiles(name)')
        .gte('created_at', since.toISOString())
        .order('created_at', { ascending: true })

      const all = (data ?? []) as VisitRow[]
      const byOutlet = new Map<string, VisitRow[]>()
      for (const v of all) {
        const list = byOutlet.get(v.outlet_id) ?? []
        list.push(v)
        byOutlet.set(v.outlet_id, list)
      }

      const now = Date.now()
      const overdue = all.filter((v) => {
        if (v.outcome !== 'not_available') return false
        const visitTime = new Date(v.created_at).getTime()
        const windowEnd = visitTime + SEVEN_DAYS_MS
        if (windowEnd > now) return false // window still open, not debt yet
        const followUp = (byOutlet.get(v.outlet_id) ?? []).some((other) => {
          const otherTime = new Date(other.created_at).getTime()
          return other.id !== v.id && otherTime > visitTime && otherTime <= windowEnd
        })
        return !followUp
      })

      setDebt(overdue)
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="p-4">
      <h1 className="mb-1 text-lg font-semibold text-slate-900">Revisit Debt</h1>
      <p className="mb-3 text-sm text-slate-500">
        "Not available" visits with no follow-up visit to the same outlet within 7 days.
      </p>
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      <ul className="space-y-2">
        {debt.map((v) => (
          <li key={v.id} className="rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <p className="font-medium text-slate-900">{v.outlets?.name}</p>
              <span className="text-xs text-slate-400">{v.profiles?.name}</span>
            </div>
            <p className="text-xs text-slate-500">
              Not available since {new Date(v.created_at).toLocaleDateString()}
            </p>
          </li>
        ))}
        {!loading && debt.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-400">No overdue revisits.</p>
        )}
      </ul>
    </div>
  )
}
