// Date helpers. All dates are plain "YYYY-MM-DD" strings (ISO dates without a time).
// Why strings: the APIs speak in these, and a string has no time zone, so a day
// can't silently shift by one when the browser is in a different zone.

export const FORECAST_DAYS = 16 // Open-Meteo forecasts today + 15 days
export const MAX_TRIP_DAYS = 30
export const MAX_DAYS_AHEAD = 365

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/

export function isIsoDate(s: string): boolean {
  if (!ISO_RE.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

/** Today's date in the browser's local time zone. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Every date from start to end, both included. */
export function daysBetween(start: string, end: string): string[] {
  const days: string[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d)
  return days
}

/** Returns a Spanish error message for the UI, or null if the range is fine. */
export function validateRange(start: string, end: string, today: string): string | null {
  if (!start || !end) return 'Elegí la fecha de ida y la de vuelta.'
  if (!isIsoDate(start) || !isIsoDate(end)) return 'Alguna fecha no es válida.'
  if (start < today) return 'La fecha de ida ya pasó.'
  if (end < start) return 'La vuelta es antes que la ida.'
  if (daysBetween(start, end).length > MAX_TRIP_DAYS)
    return `El viaje puede durar hasta ${MAX_TRIP_DAYS} días.`
  if (end > addDays(today, MAX_DAYS_AHEAD)) return 'Planificá hasta un año para adelante.'
  return null
}

/** Same calendar day one year earlier. Feb 29 becomes Feb 28. */
export function sameDayLastYear(iso: string): string {
  const [y, m, d] = iso.split('-')
  const prev = `${Number(y) - 1}-${m}-${d}`
  return isIsoDate(prev) ? prev : `${Number(y) - 1}-${m}-28`
}

/** Splits trip days into the ones Open-Meteo can forecast and the ones further out. */
export function splitByForecastWindow(days: string[], today: string) {
  const lastForecastDay = addDays(today, FORECAST_DAYS - 1)
  return {
    forecast: days.filter((d) => d >= today && d <= lastForecastDay),
    beyond: days.filter((d) => d > lastForecastDay),
    lastForecastDay,
  }
}

export function formatDayEs(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`)
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(d)
}
