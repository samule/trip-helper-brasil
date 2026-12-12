// Turn the saved trip into a file you can download: Markdown (to read or paste
// into notes) or JSON (to keep the data as-is). Pure functions, no DOM: the
// download itself (Blob + link) lives in the component.

import { daysBetween, formatDayEs } from './dates'
import { osmMapUrl } from './map'
import type { Trip } from './storage'

/** A trip that is ready to export: it has a place and valid dates. */
export type ReadyTrip = Trip & { place: NonNullable<Trip['place']> }

/** Only the trip's days: the saved plan can keep items for dates you later dropped. */
function planByDay(trip: ReadyTrip) {
  return daysBetween(trip.start, trip.end).map((date) => ({
    date,
    items: (trip.plan[date] ?? []).map((i) => i.text),
  }))
}

export function tripToMarkdown(trip: ReadyTrip): string {
  const { place } = trip
  const days = planByDay(trip)
  const lines = [
    `# Viaje a ${place.name}`,
    '',
    `- **Destino:** ${place.displayName}`,
    `- **Fechas:** del ${formatDayEs(trip.start)} al ${formatDayEs(trip.end)} (${days.length} ${days.length === 1 ? 'día' : 'días'})`,
    `- **Mapa:** ${osmMapUrl(place.lat, place.lon)}`,
  ]
  for (const d of days) {
    lines.push('', `## ${formatDayEs(d.date)} (${d.date})`, '')
    if (d.items.length === 0) lines.push('_Sin planes todavía._')
    else lines.push(...d.items.map((text) => `- ${text}`))
  }
  return lines.join('\n') + '\n'
}

export function tripToJson(trip: ReadyTrip): string {
  const { place } = trip
  const data = {
    place: { name: place.name, displayName: place.displayName, lat: place.lat, lon: place.lon },
    start: trip.start,
    end: trip.end,
    mapUrl: osmMapUrl(place.lat, place.lon),
    days: planByDay(trip),
  }
  return JSON.stringify(data, null, 2) + '\n'
}

/** "Florianópolis" -> "viaje-florianopolis-2026-12-14" (no accents or spaces in file names). */
export function exportFileName(trip: ReadyTrip, ext: 'md' | 'json'): string {
  const slug = trip.place.name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // drop accents: "ó" -> "o"
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `viaje-${slug || 'brasil'}-${trip.start}.${ext}`
}
