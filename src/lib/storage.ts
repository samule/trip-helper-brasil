// The trip lives in the browser's localStorage: no account, no server.
// Clearing site data in the browser erases it.

import type { Place } from './geocode'

export type PlanItem = { id: string; text: string }

export type Trip = {
  place: Place | null
  start: string
  end: string
  plan: Record<string, PlanItem[]> // date -> items; kept even if you change the dates
}

const KEY = 'trip-helper-brasil:trip:v1'

export const emptyTrip = (): Trip => ({ place: null, start: '', end: '', plan: {} })

export function loadTrip(): Trip {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptyTrip()
    return { ...emptyTrip(), ...JSON.parse(raw) }
  } catch {
    return emptyTrip()
  }
}

export function saveTrip(trip: Trip): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(trip))
  } catch {
    // private mode or full storage: the app still works, it just won't remember
  }
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10)
}
