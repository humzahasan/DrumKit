import { useTodaysVisits } from './useTodaysVisits'

const OUTCOME_LABEL: Record<string, string> = {
  order: 'Order',
  no_order: 'No Order',
  not_available: 'Not Available',
  revisit: 'Revisit',
}

export default function TodayTable() {
  const { visits, loading } = useTodaysVisits()

  return (
    <div className="p-4">
      <h1 className="mb-3 text-lg font-semibold text-slate-900">Today's Visits</h1>
      {loading && <p className="text-sm text-slate-400">Loading…</p>}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Salesman</th>
              <th className="px-3 py-2">Outlet</th>
              <th className="px-3 py-2">Time</th>
              <th className="px-3 py-2">Outcome</th>
              <th className="px-3 py-2">Distance</th>
              <th className="px-3 py-2">Flag</th>
            </tr>
          </thead>
          <tbody>
            {visits.map((v) => (
              <tr key={v.id} className="border-b border-slate-100 last:border-0">
                <td className="px-3 py-2">{v.profiles?.name ?? '—'}</td>
                <td className="px-3 py-2">{v.outlets?.name ?? '—'}</td>
                <td className="px-3 py-2">{new Date(v.created_at).toLocaleTimeString()}</td>
                <td className="px-3 py-2">{OUTCOME_LABEL[v.outcome]}</td>
                <td className="px-3 py-2">{v.distance_m != null ? `${Math.round(v.distance_m)}m` : '—'}</td>
                <td className="px-3 py-2">
                  {v.flagged && (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                      Flagged
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {!loading && visits.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-sm text-slate-400">
                  No visits yet today.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
