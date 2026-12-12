import { vi } from 'vitest'

/** A fake fetch: pass a function that gets the URL and returns [status, body]. */
export function mockFetch(handler: (url: string) => [number, unknown]) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const [status, body] = handler(String(input))
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  })
}

/** Builds an Open-Meteo style "daily" response for the given dates. */
export function openMeteoDaily(dates: string[], withProb = true) {
  return {
    timezone: 'America/Sao_Paulo',
    daily: {
      time: dates,
      weather_code: dates.map(() => 61),
      temperature_2m_max: dates.map((_, i) => 30 + i),
      temperature_2m_min: dates.map((_, i) => 20 + i),
      precipitation_sum: dates.map(() => 4.2),
      ...(withProb ? { precipitation_probability_max: dates.map(() => 70) } : {}),
    },
  }
}
