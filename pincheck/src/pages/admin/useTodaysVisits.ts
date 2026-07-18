import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Outlet, Profile, Visit } from '../../lib/database.types'

export type VisitRow = Visit & {
  outlets: Pick<Outlet, 'name' | 'lat' | 'lng' | 'area'> | null
  profiles: Pick<Profile, 'name'> | null
}

export function useTodaysVisits() {
  const [visits, setVisits] = useState<VisitRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)

    supabase
      .from('visits')
      .select('*, outlets(name, lat, lng, area), profiles(name)')
      .gte('created_at', startOfDay.toISOString())
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setVisits((data as VisitRow[]) ?? [])
        setLoading(false)
      })
  }, [])

  return { visits, loading }
}
