import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { getCurrentPosition, haversineMeters, GPS_ACCURACY_FLOOR_M, type GeoFix } from '../lib/geo'
import { enqueueVisit, flushOutbox } from '../lib/outbox'
import PhotoCapture from '../components/PhotoCapture'
import type { Outlet, VisitOutcome } from '../lib/database.types'

const OUTCOMES: { value: VisitOutcome; label: string }[] = [
  { value: 'order', label: 'Order' },
  { value: 'no_order', label: 'No Order' },
  { value: 'not_available', label: 'Not Available' },
  { value: 'revisit', label: 'Revisit' },
]

type Stage = 'locating' | 'weak_gps' | 'list' | 'outcome' | 'done'

export default function CheckIn() {
  const { profile } = useAuth()
  const [stage, setStage] = useState<Stage>('locating')
  const [fix, setFix] = useState<GeoFix | null>(null)
  const [outlets, setOutlets] = useState<Outlet[]>([])
  const [selected, setSelected] = useState<Outlet | null>(null)
  const [pressFix, setPressFix] = useState<GeoFix | null>(null)
  const [pressedAt, setPressedAt] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<VisitOutcome | null>(null)
  const [notes, setNotes] = useState('')
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [photoRequired, setPhotoRequired] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function locate() {
    setStage('locating')
    setError(null)
    try {
      const position = await getCurrentPosition()
      setFix(position)
      if (position.accuracy_m > GPS_ACCURACY_FLOOR_M) {
        setStage('weak_gps')
        return
      }
      const { data } = await supabase.from('outlets').select('*')
      setOutlets(data ?? [])
      setStage('list')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get GPS fix')
      setStage('weak_gps')
    }
  }

  useEffect(() => {
    locate()
  }, [])

  const sortedOutlets = useMemo(() => {
    if (!fix) return outlets
    return [...outlets].sort((a, b) => haversineMeters(fix, a) - haversineMeters(fix, b))
  }, [outlets, fix])

  async function pressCheckIn(outlet: Outlet) {
    setSelected(outlet)
    setError(null)
    try {
      const position = await getCurrentPosition()
      setPressFix(position)
      setPressedAt(new Date().toISOString())

      const { count } = await supabase
        .from('visits')
        .select('id', { count: 'exact', head: true })
        .eq('outlet_id', outlet.id)
        .eq('salesman_id', profile!.id)

      const firstEverVisit = (count ?? 0) === 0
      setPhotoRequired(firstEverVisit || Math.random() < 0.1)
      setOutcome(null)
      setNotes('')
      setPhoto(null)
      setStage('outcome')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not get GPS fix at check-in')
    }
  }

  async function submit() {
    if (!selected || !pressFix || !pressedAt || !outcome || !profile) return
    if (photoRequired && !photo) {
      setError('A photo is required for this check-in.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await enqueueVisit({
        outlet_id: selected.id,
        salesman_id: profile.id,
        lat: pressFix.lat,
        lng: pressFix.lng,
        accuracy_m: pressFix.accuracy_m,
        outcome,
        notes: notes || null,
        photo,
        captured_at: pressedAt,
      })
      await flushOutbox()
      setStage('done')
    } catch {
      // Already queued locally even if flush fails — GPS + timestamp were captured at press.
      setStage('done')
    } finally {
      setSubmitting(false)
    }
  }

  if (stage === 'locating') {
    return <Centered>Getting your location…</Centered>
  }

  if (stage === 'weak_gps') {
    return (
      <Centered>
        <p className="mb-3 font-medium text-amber-700">GPS weak — step outside / wait a few seconds</p>
        {error && <p className="mb-3 text-sm text-slate-500">{error}</p>}
        <button onClick={locate} className="rounded-lg bg-sky-500 px-4 py-2 font-medium text-white">
          Retry
        </button>
      </Centered>
    )
  }

  if (stage === 'done') {
    return (
      <Centered>
        <p className="mb-3 text-lg font-semibold text-slate-900">Check-in recorded</p>
        <p className="mb-4 text-sm text-slate-500">{selected?.name}</p>
        <button
          onClick={() => {
            setSelected(null)
            locate()
          }}
          className="rounded-lg bg-sky-500 px-4 py-2 font-medium text-white"
        >
          Check in elsewhere
        </button>
      </Centered>
    )
  }

  if (stage === 'outcome' && selected) {
    return (
      <div className="space-y-4 p-4">
        <div>
          <p className="text-sm text-slate-500">Checking in at</p>
          <h2 className="text-lg font-semibold text-slate-900">{selected.name}</h2>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Outcome</p>
          <div className="grid grid-cols-2 gap-2">
            {OUTCOMES.map((o) => (
              <button
                key={o.value}
                onClick={() => setOutcome(o.value)}
                className={`rounded-lg border py-3 text-sm font-medium ${
                  outcome === o.value
                    ? 'border-sky-500 bg-sky-50 text-sky-700'
                    : 'border-slate-300 text-slate-700'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Notes (optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <PhotoCapture
          label={photoRequired ? 'Photo (required for this check-in)' : 'Photo (optional)'}
          required={photoRequired}
          onChange={setPhoto}
        />

        {error && <p className="text-sm text-red-500">{error}</p>}

        <button
          onClick={submit}
          disabled={!outcome || submitting}
          className="w-full rounded-lg bg-sky-500 py-3 font-semibold text-white disabled:opacity-40"
        >
          {submitting ? 'Submitting…' : 'Submit Check-In'}
        </button>
        <button
          onClick={() => {
            setSelected(null)
            setStage('list')
          }}
          className="w-full py-2 text-sm text-slate-500"
        >
          Cancel
        </button>
      </div>
    )
  }

  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-900">Nearby Outlets</h1>
        {fix && <span className="text-xs text-slate-400">±{Math.round(fix.accuracy_m)}m</span>}
      </div>

      {error && <p className="mb-2 text-sm text-red-500">{error}</p>}

      <ul className="space-y-2">
        {sortedOutlets.map((outlet) => (
          <li key={outlet.id}>
            <button
              onClick={() => pressCheckIn(outlet)}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm"
            >
              <div>
                <p className="font-medium text-slate-900">{outlet.name}</p>
                <p className="text-xs text-slate-500">
                  {outlet.type} · {outlet.area ?? 'no area'}
                  {outlet.status === 'self_reported' && ' · pending review'}
                </p>
              </div>
              {fix && (
                <span className="text-xs font-medium text-slate-400">
                  {Math.round(haversineMeters(fix, outlet))}m
                </span>
              )}
            </button>
          </li>
        ))}
        {sortedOutlets.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-400">No outlets yet.</p>
        )}
      </ul>

      <Link
        to="/new-outlet"
        className="mt-4 block w-full rounded-lg border border-dashed border-slate-300 py-3 text-center text-sm text-slate-500"
      >
        Outlet not in list?
      </Link>
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center p-6 text-center">{children}</div>
  )
}
