// Hand-written to match supabase/migrations/0001_init.sql.
// Regenerate with `supabase gen types typescript` once the project is live.

export type Role = 'admin' | 'salesman'
export type OutletType = 'chemist' | 'doctor' | 'stockist'
export type OutletStatus = 'verified' | 'self_reported'
export type VisitOutcome = 'order' | 'no_order' | 'not_available' | 'revisit'

export interface Profile {
  id: string
  name: string
  role: Role
  phone: string | null
  active: boolean
}

export interface Outlet {
  id: string
  name: string
  type: OutletType
  lat: number
  lng: number
  area: string | null
  status: OutletStatus
  created_by: string
  created_at: string
}

export interface Visit {
  id: string
  outlet_id: string
  salesman_id: string
  lat: number
  lng: number
  accuracy_m: number
  distance_m: number | null
  flagged: boolean
  outcome: VisitOutcome
  notes: string | null
  photo_url: string | null
  captured_at: string
  created_at: string
}

