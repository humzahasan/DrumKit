import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Profile, Visit } from '../../lib/database.types'

interface SalesmanStats {
  profile: Profile
  totalVisits: number
  activeDays: number
  visitsPerDay: number
  orderPct: number
  notAvailablePct: number
}

export default function Stats() {
  const [rows, setRows] = useState<SalesmanStats[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const monthAgo = new Date()
      monthAgo.setDate(monthAgo.getDate() - 30)

      const [{ data: salesmen }, { data: visits }] = await Promise.all([
        supabase.from('profiles').select('*').eq('role', 'salesman'),
        supabase.from('visits').select('*').gte('created_at', monthAgo.toISOString()),
      ])

      const byId = new Map<string, Visit[]>()
      for (const v of (visits ?? []) as Visit[]) {
        const list = byId.get(v.salesman_id) ?? []
        list.push(v)
        byId.set(v.salesman_id, list)
      }

      const computed = ((salesmen ?? []) as Profile[]).map((profile) => {
        const list = byId.get(profile.id) ?? []
        const activeDays = new Set(list.map((v) => new Date(v.created_at).toDateString())).size
        const total = list.length
        const orders = list.filter((v) => v.outcome === 'order').length
        const notAvailable = list.filter((v) => v.outcome === 'not_available').length
        return {
          profile,
          totalVisits: total,
          activeDays,
          visitsPerDay: activeDays > 0 ? total / activeDays : 0,
          orderPct: total > 0 ? (orders / total) * 100 : 0,
          notAvailablePct: total > 0 ? (notAvailable / total) * 100 : 0,
        }
      })

      setRows(computed)
      setLoading(false)
    }
    load()
  }, [])

  return (
    <div className="p-4">
      <h1 className="mb-1 text-lg font-semibold text-slate-900">Monthly Stats</h1>
      <p className="mb-3 text-sm text-slate-500">
        Genuine "not available" runs ~10-15% for everyone — a big outlier is worth a look.
      </p>
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.profile.id} className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="font-medium text-slate-900">{r.profile.name}</p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <Stat label="Visits/day" value={r.visitsPerDay.toFixed(1)} />
              <Stat label="Order conv." value={`${r.orderPct.toFixed(0)}%`} />
              <Stat
                label="Not available"
                value={`${r.notAvailablePct.toFixed(0)}%`}
                warn={r.notAvailablePct > 25}
              />
            </div>
          </div>
        ))}
        {!loading && rows.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-400">No salesmen yet.</p>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded bg-slate-50 p-2">
      <p className={`text-lg font-semibold ${warn ? 'text-amber-600' : 'text-slate-900'}`}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  )
}
