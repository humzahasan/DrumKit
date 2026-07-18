import { openDB, type IDBPDatabase } from 'idb'
import { supabase } from './supabase'
import type { VisitOutcome } from './database.types'

export interface QueuedVisit {
  localId: string
  outlet_id: string
  salesman_id: string
  lat: number
  lng: number
  accuracy_m: number
  outcome: VisitOutcome
  notes: string | null
  photo: Blob | null
  /** Client clock at button-press time. Server `created_at` is the source of truth;
   * this is stored/shown separately so admins can spot large client/server clock drift. */
  captured_at: string
  attempts: number
}

const DB_NAME = 'xeniam-outbox'
const STORE = 'visits'

let dbPromise: Promise<IDBPDatabase> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore(STORE, { keyPath: 'localId' })
      },
    })
  }
  return dbPromise
}

export async function enqueueVisit(item: Omit<QueuedVisit, 'localId' | 'attempts'>) {
  const db = await getDb()
  const localId = crypto.randomUUID()
  await db.put(STORE, { ...item, localId, attempts: 0 } satisfies QueuedVisit)
  return localId
}

export async function listQueuedVisits(): Promise<QueuedVisit[]> {
  const db = await getDb()
  return db.getAll(STORE)
}

async function submitVisit(item: QueuedVisit) {
  let photo_url: string | null = null
  if (item.photo) {
    const path = `${item.salesman_id}/${item.outlet_id}/${item.localId}.jpg`
    const { error: uploadError } = await supabase.storage.from('visit-photos').upload(path, item.photo, {
      contentType: 'image/jpeg',
      upsert: false,
    })
    if (uploadError) throw uploadError
    const { data } = supabase.storage.from('visit-photos').getPublicUrl(path)
    photo_url = data.publicUrl
  }

  const { error } = await supabase.from('visits').insert({
    outlet_id: item.outlet_id,
    salesman_id: item.salesman_id,
    lat: item.lat,
    lng: item.lng,
    accuracy_m: item.accuracy_m,
    outcome: item.outcome,
    notes: item.notes,
    photo_url,
    captured_at: item.captured_at,
  })
  if (error) throw error
}

/** Retries every queued visit. Items that still fail (offline, server error) stay
 * queued for the next flush — called on app load and on 'online'. */
export async function flushOutbox(): Promise<{ succeeded: number; failed: number }> {
  const db = await getDb()
  const items = await db.getAll(STORE)
  let succeeded = 0
  let failed = 0
  for (const item of items) {
    try {
      await submitVisit(item)
      await db.delete(STORE, item.localId)
      succeeded++
    } catch {
      await db.put(STORE, { ...item, attempts: item.attempts + 1 })
      failed++
    }
  }
  return { succeeded, failed }
}

export function startOutboxSync() {
  flushOutbox()
  window.addEventListener('online', () => {
    flushOutbox()
  })
  const interval = setInterval(() => {
    if (navigator.onLine) flushOutbox()
  }, 30_000)
  return () => clearInterval(interval)
}
