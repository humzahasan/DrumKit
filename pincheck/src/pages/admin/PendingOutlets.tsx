import { useEffect, useState } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { supabase } from '../../lib/supabase'
import type { Outlet } from '../../lib/database.types'

interface PendingOutlet extends Outlet {
  boardPhotoUrl: string
}

export default function PendingOutlets() {
  const [outlets, setOutlets] = useState<PendingOutlet[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('outlets')
      .select('*')
      .eq('status', 'self_reported')
      .order('created_at', { ascending: true })

    const withPhotos = ((data ?? []) as Outlet[]).map((o) => {
      const path = `${o.created_by}/${o.id}/board.jpg`
      const { data: url } = supabase.storage.from('outlet-photos').getPublicUrl(path)
      return { ...o, boardPhotoUrl: url.publicUrl }
    })
    setOutlets(withPhotos)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  async function approve(id: string) {
    setBusyId(id)
    await supabase.from('outlets').update({ status: 'verified' }).eq('id', id)
    setOutlets((prev) => prev.filter((o) => o.id !== id))
    setBusyId(null)
  }

  async function reject(id: string) {
    setBusyId(id)
    await supabase.from('outlets').delete().eq('id', id)
    setOutlets((prev) => prev.filter((o) => o.id !== id))
    setBusyId(null)
  }

  const center: [number, number] = outlets.length > 0 ? [outlets[0].lat, outlets[0].lng] : [26.8467, 80.9462]

  return (
    <div className="p-4">
      <h1 className="mb-3 text-lg font-semibold text-slate-900">Pending Outlets</h1>
      {loading && <p className="text-sm text-slate-400">Loading…</p>}

      {outlets.length > 0 && (
        <div className="mb-4 h-56 overflow-hidden rounded-lg border border-slate-200">
          <MapContainer center={center} zoom={12} className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {outlets.map((o) => (
              <CircleMarker key={o.id} center={[o.lat, o.lng]} radius={8} pathOptions={{ color: '#f97316' }}>
                <Popup>{o.name}</Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      )}

      <div className="space-y-3">
        {outlets.map((o) => (
          <div key={o.id} className="flex gap-3 rounded-lg border border-slate-200 bg-white p-3">
            <img src={o.boardPhotoUrl} alt={o.name} className="h-20 w-20 flex-shrink-0 rounded object-cover" />
            <div className="flex-1">
              <p className="font-medium text-slate-900">{o.name}</p>
              <p className="text-xs text-slate-500">
                {o.type} · {o.area ?? 'no area'}
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => approve(o.id)}
                  disabled={busyId === o.id}
                  className="rounded bg-emerald-500 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
                >
                  Approve
                </button>
                <button
                  onClick={() => reject(o.id)}
                  disabled={busyId === o.id}
                  className="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 disabled:opacity-40"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        ))}
        {!loading && outlets.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-400">Nothing pending review.</p>
        )}
      </div>
    </div>
  )
}
