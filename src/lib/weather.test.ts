import { describe, expect, it } from 'vitest'
import { daysBetween } from './dates'
import { mockFetch, openMeteoDaily } from '../test-utils'
import { buildForecastUrl, dailyToRows, describeCode, fetchTripWeather } from './weather'

const today = '2026-12-12'

describe('dailyToRows (columns -> rows)', () => {
  it('lines fields up by index', () => {
    const rows = dailyToRows(openMeteoDaily(['2026-12-20', '2026-12-21']))
    expect(rows.get('2026-12-21')).toEqual({
      sourceDate: '2026-12-21',
      code: 61,
      tMax: 31,
      tMin: 21,
      precipMm: 4.2,
      precipProb: 70,
    })
  })
  it('missing fields become null', () => {
    const rows = dailyToRows({ daily: { time: ['2026-12-20'], temperature_2m_max: [null] } })
    expect(rows.get('2026-12-20')).toMatchObject({ tMax: null, tMin: null, precipProb: null, code: null })
  })
  it('throws on a response without daily data', () => {
    expect(() => dailyToRows({ error: true })).toThrow(/sin datos diarios/)
  })
})

describe('buildForecastUrl', () => {
  it('asks for daily fields in local time', () => {
    const u = new URL(buildForecastUrl(-27.5973, -48.5496, '2026-12-20', '2026-12-22'))
    expect(u.searchParams.get('timezone')).toBe('auto')
    expect(u.searchParams.get('start_date')).toBe('2026-12-20')
    expect(u.searchParams.get('daily')).toContain('temperature_2m_max')
  })
})

describe('fetchTripWeather', () => {
  it('inside the window: one forecast call, every day filled', async () => {
    const days = daysBetween('2026-12-20', '2026-12-22')
    const fetchFn = mockFetch(() => [200, openMeteoDaily(days)])
    const r = await fetchTripWeather(-27.6, -48.5, days, today, fetchFn)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(String(fetchFn.mock.calls[0][0])).toContain('api.open-meteo.com/v1/forecast')
    expect(r.usedLastYear).toBe(false)
    expect(days.every((d) => r.byDate[d]?.source === 'forecast')).toBe(true)
  })

  it('beyond the window: archive call for last year, mapped back to trip days', async () => {
    const days = daysBetween('2027-02-01', '2027-02-02')
    const fetchFn = mockFetch((url) => {
      expect(url).toContain('archive-api.open-meteo.com')
      expect(url).toContain('start_date=2026-02-01')
      return [200, openMeteoDaily(['2026-02-01', '2026-02-02'], false)]
    })
    const r = await fetchTripWeather(-27.6, -48.5, days, today, fetchFn)
    expect(r.usedLastYear).toBe(true)
    expect(r.byDate['2027-02-02']).toMatchObject({ source: 'last-year', sourceDate: '2026-02-02', tMax: 31 })
  })

  it('straddling the edge: both calls, each day from the right one', async () => {
    const days = daysBetween('2026-12-27', '2026-12-28')
    const fetchFn = mockFetch((url) =>
      url.includes('archive') ? [200, openMeteoDaily(['2025-12-28'], false)] : [200, openMeteoDaily(['2026-12-27'])],
    )
    const r = await fetchTripWeather(-27.6, -48.5, days, today, fetchFn)
    expect(fetchFn).toHaveBeenCalledTimes(2)
    expect(r.byDate['2026-12-27']?.source).toBe('forecast')
    expect(r.byDate['2026-12-28']?.source).toBe('last-year')
  })

  it('turns an Open-Meteo error into a readable message', async () => {
    const fetchFn = mockFetch(() => [400, { error: true, reason: 'Parameter start_date is out of allowed range' }])
    await expect(fetchTripWeather(-27.6, -48.5, ['2026-12-20'], today, fetchFn)).rejects.toThrow(/400: Parameter/)
  })
})

describe('describeCode', () => {
  it('maps WMO codes', () => {
    expect(describeCode(0)).toBe('Despejado')
    expect(describeCode(63)).toBe('Lluvia')
    expect(describeCode(96)).toBe('Tormenta')
    expect(describeCode(null)).toBe('Sin dato')
  })
})
