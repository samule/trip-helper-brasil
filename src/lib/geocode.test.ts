import { beforeEach, describe, expect, it } from 'vitest'
import { mockFetch } from '../test-utils'
import { _resetThrottle, buildSearchUrl, parsePlaces, searchPlaces } from './geocode'

const floripa = [
  {
    place_id: 7692565,
    name: 'Florianópolis',
    display_name: 'Florianópolis, Santa Catarina, Región Sur, Brasil',
    lat: '-27.5973002',
    lon: '-48.5496098',
  },
]

beforeEach(() => {
  localStorage.clear()
  _resetThrottle()
})

describe('buildSearchUrl', () => {
  it('restricts to Brazil and asks for JSON', () => {
    const u = new URL(buildSearchUrl('  Florianopolis '))
    expect(u.searchParams.get('countrycodes')).toBe('br')
    expect(u.searchParams.get('format')).toBe('jsonv2')
    expect(u.searchParams.get('q')).toBe('Florianopolis')
  })
})

describe('parsePlaces', () => {
  it('turns string coordinates into numbers', () => {
    expect(parsePlaces(floripa)[0]).toEqual({
      id: 7692565,
      name: 'Florianópolis',
      displayName: 'Florianópolis, Santa Catarina, Región Sur, Brasil',
      lat: -27.5973002,
      lon: -48.5496098,
    })
  })
  it('rejects a non-array', () => {
    expect(() => parsePlaces({ error: 'x' })).toThrow()
  })
})

describe('searchPlaces', () => {
  it('caches: the same search (any casing) hits the API once', async () => {
    const fetchFn = mockFetch(() => [200, floripa])
    await searchPlaces('Florianopolis', fetchFn)
    const again = await searchPlaces('  florianopolis ', fetchFn)
    expect(fetchFn).toHaveBeenCalledTimes(1)
    expect(again[0].lat).toBeCloseTo(-27.597)
  })
  it('does not cache empty results', async () => {
    const fetchFn = mockFetch(() => [200, []])
    expect(await searchPlaces('xyzzy', fetchFn)).toEqual([])
    _resetThrottle()
    await searchPlaces('xyzzy', fetchFn)
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })
  it('waits about a second between two real requests', async () => {
    const fetchFn = mockFetch(() => [200, floripa])
    const t0 = Date.now()
    await searchPlaces('a', fetchFn)
    await searchPlaces('b', fetchFn)
    expect(Date.now() - t0).toBeGreaterThanOrEqual(950)
  })
  it('explains a 429', async () => {
    const fetchFn = mockFetch(() => [429, {}])
    await expect(searchPlaces('a', fetchFn)).rejects.toThrow(/Esperá/)
  })
})
