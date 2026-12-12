// Open-Meteo weather. Free, no API key.
// Forecast API: https://open-meteo.com/en/docs            (today + 15 days only)
// Archive API:  https://open-meteo.com/en/docs/historical-weather-api
//
// The honest fallback: for trip days past the 16-day forecast window there is no real
// forecast, so we show what the weather WAS on the same day last year, clearly
// labelled as a reference, not a prediction.

import { ApiError, getJson, type FetchFn } from './http'
import { sameDayLastYear, splitByForecastWindow } from './dates'

export const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
export const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive'

export type WeatherSource = 'forecast' | 'last-year'

export type DayWeather = {
  date: string // the trip day this row is for
  sourceDate: string // the day the numbers come from (differs for 'last-year')
  source: WeatherSource
  code: number | null // WMO weather code
  tMax: number | null
  tMin: number | null
  precipMm: number | null
  precipProb: number | null // forecast only
}

const FORECAST_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_sum',
  'precipitation_probability_max',
]
const ARCHIVE_FIELDS = FORECAST_FIELDS.slice(0, 4) // no probability for the past

function buildUrl(base: string, lat: number, lon: number, start: string, end: string, fields: string[]) {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    daily: fields.join(','),
    timezone: 'auto', // days follow the place's local time, not UTC
    start_date: start,
    end_date: end,
  })
  return `${base}?${params}`
}

export const buildForecastUrl = (lat: number, lon: number, start: string, end: string) =>
  buildUrl(FORECAST_URL, lat, lon, start, end, FORECAST_FIELDS)

export const buildArchiveUrl = (lat: number, lon: number, start: string, end: string) =>
  buildUrl(ARCHIVE_URL, lat, lon, start, end, ARCHIVE_FIELDS)

type DailyBlock = {
  time: string[]
  weather_code?: (number | null)[]
  temperature_2m_max?: (number | null)[]
  temperature_2m_min?: (number | null)[]
  precipitation_sum?: (number | null)[]
  precipitation_probability_max?: (number | null)[]
}

/**
 * Open-Meteo answers in "columns": one array per field, all lined up by index.
 *   daily.time[2] goes with daily.temperature_2m_max[2]
 * The UI wants "rows": one object per day. This turns columns into rows,
 * keyed by date so we can look a day up directly.
 */
export function dailyToRows(json: unknown): Map<string, Omit<DayWeather, 'date' | 'source'>> {
  const daily = (json as { daily?: DailyBlock })?.daily
  if (!daily || !Array.isArray(daily.time)) throw new ApiError('Respuesta del clima sin datos diarios.')
  const at = (arr: (number | null)[] | undefined, i: number) => arr?.[i] ?? null
  const rows = new Map<string, Omit<DayWeather, 'date' | 'source'>>()
  daily.time.forEach((day, i) => {
    rows.set(day, {
      sourceDate: day,
      code: at(daily.weather_code, i),
      tMax: at(daily.temperature_2m_max, i),
      tMin: at(daily.temperature_2m_min, i),
      precipMm: at(daily.precipitation_sum, i),
      precipProb: at(daily.precipitation_probability_max, i),
    })
  })
  return rows
}

export type TripWeather = {
  byDate: Record<string, DayWeather | undefined>
  lastForecastDay: string
  usedLastYear: boolean
}

export async function fetchTripWeather(
  lat: number,
  lon: number,
  days: string[],
  today: string,
  fetchFn: FetchFn = fetch,
): Promise<TripWeather> {
  const { forecast, beyond, lastForecastDay } = splitByForecastWindow(days, today)
  const byDate: Record<string, DayWeather | undefined> = {}

  // Two independent requests, so run them at the same time.
  const [forecastRows, pastRows] = await Promise.all([
    forecast.length
      ? getJson(buildForecastUrl(lat, lon, forecast[0], forecast[forecast.length - 1]), fetchFn).then(dailyToRows)
      : null,
    beyond.length
      ? getJson(
          buildArchiveUrl(lat, lon, sameDayLastYear(beyond[0]), sameDayLastYear(beyond[beyond.length - 1])),
          fetchFn,
        ).then(dailyToRows)
      : null,
  ])

  for (const d of forecast) {
    const row = forecastRows?.get(d)
    if (row) byDate[d] = { ...row, date: d, source: 'forecast' }
  }
  for (const d of beyond) {
    const row = pastRows?.get(sameDayLastYear(d))
    if (row) byDate[d] = { ...row, date: d, source: 'last-year', precipProb: null }
  }
  return { byDate, lastForecastDay, usedLastYear: beyond.length > 0 }
}

// WMO weather codes -> short Spanish label. https://open-meteo.com/en/docs (bottom of page)
export function describeCode(code: number | null): string {
  if (code === null) return 'Sin dato'
  if (code === 0) return 'Despejado'
  if (code <= 2) return 'Parcialmente nublado'
  if (code === 3) return 'Nublado'
  if (code <= 48) return 'Niebla'
  if (code <= 57) return 'Llovizna'
  if (code <= 67) return 'Lluvia'
  if (code <= 77) return 'Nieve'
  if (code <= 82) return 'Chaparrones'
  if (code <= 86) return 'Nevadas'
  return 'Tormenta'
}
