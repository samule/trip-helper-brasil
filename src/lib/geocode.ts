// Nominatim (OpenStreetMap) geocoding: turn "Florianópolis" into coordinates.
// Usage policy: https://operations.osmfoundation.org/policies/nominatim/
// - max 1 request per second  -> throttle below
// - no search-as-you-type     -> we only search when the form is submitted
// - cache results             -> localStorage, so the same search never hits the API twice
// - identify the app          -> browsers can't set User-Agent, but they send the Referer
//                                (the site's address) automatically, which the policy accepts

import { ApiError, getJson, type FetchFn } from './http'

export const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search'
const CACHE_KEY = 'trip-helper-brasil:geocode:v1'
const MIN_GAP_MS = 1000

export type Place = {
  id: number
  name: string
  displayName: string
  lat: number
  lon: number
}

export function buildSearchUrl(query: string): string {
  const params = new URLSearchParams({
    q: query.trim(),
    format: 'jsonv2',
    countrycodes: 'br', // Brazil only
    limit: '5',
    'accept-language': 'es',
  })
  return `${NOMINATIM_URL}?${params}`
}

type NominatimHit = { place_id: number; name?: string; display_name: string; lat: string; lon: string }

export function parsePlaces(json: unknown): Place[] {
  if (!Array.isArray(json)) throw new ApiError('Respuesta inesperada del buscador de lugares.')
  return (json as NominatimHit[]).map((h) => ({
    id: h.place_id,
    name: h.name || h.display_name.split(',')[0],
    displayName: h.display_name,
    lat: Number(h.lat), // Nominatim sends coordinates as strings
    lon: Number(h.lon),
  }))
}

function normalize(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, ' ')
}

function readCache(): Record<string, Place[]> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

let lastRequestAt = 0
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function searchPlaces(query: string, fetchFn: FetchFn = fetch): Promise<Place[]> {
  const key = normalize(query)
  if (!key) return []
  const cache = readCache()
  if (cache[key]) return cache[key]

  const wait = lastRequestAt + MIN_GAP_MS - Date.now()
  if (wait > 0) await sleep(wait)
  lastRequestAt = Date.now()

  const places = parsePlaces(await getJson(buildSearchUrl(query), fetchFn))
  if (places.length > 0) {
    cache[key] = places
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
    } catch {
      // storage full or blocked: just skip caching
    }
  }
  return places
}

/** For tests only. */
export function _resetThrottle() {
  lastRequestAt = 0
}
