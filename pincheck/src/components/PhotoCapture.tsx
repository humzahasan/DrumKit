import { useRef, useState } from 'react'
import { compressPhoto } from '../lib/photo'

export default function PhotoCapture({
  required,
  label,
  onChange,
}: {
  required?: boolean
  label: string
  onChange: (blob: Blob | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const blob = await compressPhoto(file)
      setPreview(URL.createObjectURL(blob))
      onChange(blob)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />
      {preview ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="relative block h-40 w-full overflow-hidden rounded-lg border border-slate-300"
        >
          <img src={preview} alt="Captured" className="h-full w-full object-cover" />
          <span className="absolute bottom-1 right-1 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
            Retake
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex h-24 w-full items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-sm text-slate-500"
        >
          {busy ? 'Compressing…' : 'Tap to take photo'}
        </button>
      )}
    </div>
  )
}
