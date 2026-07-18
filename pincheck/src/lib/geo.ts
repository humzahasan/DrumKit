export interface GeoFix {
  lat: number
  lng: number
  accuracy_m: number
}

/** Reads a single high-accuracy GPS fix. Rejects if the browser denies/errors. */
export function getCurrentPosition(options?: PositionOptions): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported on this device'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy_m: pos.coords.accuracy,
        })
      },
      (err) => reject(err),
      {
        enableHighAccuracy: true,
        timeout: 15_000,
        maximumAge: 0,
        ...options,
      },
    )
  })
}

/** Distance in meters between two lat/lng points (haversine). Client-side use is
 * for sorting/UX only — the trusted distance_m is computed server-side by a DB trigger. */
export function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2)
  return 2 * R * Math.asin(Math.sqrt(h))
}

export const GPS_ACCURACY_FLOOR_M = 100
export const FLAG_DISTANCE_M = 200
