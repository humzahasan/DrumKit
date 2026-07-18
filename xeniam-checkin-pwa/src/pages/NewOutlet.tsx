import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { getCurrentPosition, type GeoFix } from '../lib/geo'
import PhotoCapture from '../components/PhotoCapture'
import type { OutletType } from '../lib/database.types'

const TYPES: OutletType[] = ['chemist', 'doctor', 'stockist']

export default function NewOutlet() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [type, setType] = useState<OutletType>('chemist')
  const [area, setArea] = useState('')
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [fix, setFix] = useState<GeoFix | null>(null)
  const [locating, setLocating] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getCurrentPosition()
      .then(setFix)
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not get GPS fix'))
      .finally(() => setLocating(false))
  }, [])

  async function submit() {
    if (!profile || !fix || !name.trim() || !photo) {
      setError('Name, GPS pin, and a photo of the shop board are all required.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const { data: outlet, error: insertError } = await supabase
        .from('outlets')
        .insert({
          name: name.trim(),
          type,
          area: area.trim() || null,
          lat: fix.lat,
          lng: fix.lng,
          status: 'self_reported',
          created_by: profile.id,
        })
        .select()
        .single()
      if (insertError) throw insertError

      const path = `${profile.id}/${outlet.id}/board.jpg`
      const { error: uploadError } = await supabase.storage.from('outlet-photos').upload(path, photo, {
        contentType: 'image/jpeg',
      })
      if (uploadError) throw uploadError

      navigate('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save outlet')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-lg font-semibold text-slate-900">New Outlet</h1>
      <p className="text-sm text-slate-500">
        This saves as pending until admin reviews it. Current GPS becomes the outlet pin.
      </p>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="Shop name"
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Type</label>
        <div className="grid grid-cols-3 gap-2">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`rounded-lg border py-2 text-sm capitalize ${
                type === t ? 'border-sky-500 bg-sky-50 text-sky-700' : 'border-slate-300 text-slate-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-slate-700">Area (optional)</label>
        <input
          value={area}
          onChange={(e) => setArea(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="e.g. Aminabad"
        />
      </div>

      <PhotoCapture label="Photo of shop board" required onChange={setPhoto} />

      <p className="text-xs text-slate-400">
        {locating ? 'Getting GPS pin…' : fix ? `Pin: ${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)}` : 'No GPS fix'}
      </p>

      {error && <p className="text-sm text-red-500">{error}</p>}

      <button
        onClick={submit}
        disabled={submitting || locating}
        className="w-full rounded-lg bg-sky-500 py-3 font-semibold text-white disabled:opacity-40"
      >
        {submitting ? 'Saving…' : 'Save Outlet'}
      </button>
    </div>
  )
}
