import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { useTodaysVisits } from './useTodaysVisits'

const PALETTE = ['#0ea5e9', '#f97316', '#22c55e', '#a855f7', '#ef4444', '#eab308', '#14b8a6', '#ec4899']

function colorFor(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  return PALETTE[hash % PALETTE.length]
}

export default function MapView() {
  const { visits, loading } = useTodaysVisits()
  const withCoords = visits.filter((v) => v.outlets)

  const center: [number, number] =
    withCoords.length > 0 ? [withCoords[0].outlets!.lat, withCoords[0].outlets!.lng] : [26.8467, 80.9462]

  return (
    <div className="h-full">
      {loading && <p className="p-4 text-sm text-slate-400">Loading…</p>}
      <MapContainer center={center} zoom={12} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {withCoords.map((v) => (
          <CircleMarker
            key={v.id}
            center={[v.outlets!.lat, v.outlets!.lng]}
            radius={8}
            pathOptions={{ color: colorFor(v.profiles?.name ?? ''), fillOpacity: 0.8 }}
          >
            <Popup>
              <strong>{v.profiles?.name}</strong>
              <br />
              {v.outlets?.name}
              <br />
              {new Date(v.created_at).toLocaleTimeString()} · {v.outcome}
              {v.flagged && (
                <>
                  <br />
                  <span style={{ color: '#b45309' }}>Flagged — {Math.round(v.distance_m ?? 0)}m off pin</span>
                </>
              )}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  )
}
