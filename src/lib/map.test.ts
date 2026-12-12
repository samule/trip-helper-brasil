import { describe, expect, it } from 'vitest'
import { osmMapUrl } from './map'

describe('osmMapUrl', () => {
  it('puts a marker on the place and centers the map on it at zoom 12', () => {
    expect(osmMapUrl(-27.5973002, -48.5496098)).toBe(
      'https://www.openstreetmap.org/?mlat=-27.5973&mlon=-48.54961#map=12/-27.5973/-48.54961',
    )
  })

  it('accepts another zoom', () => {
    expect(osmMapUrl(-22.9, -43.2, 15)).toBe('https://www.openstreetmap.org/?mlat=-22.9&mlon=-43.2#map=15/-22.9/-43.2')
  })
})
