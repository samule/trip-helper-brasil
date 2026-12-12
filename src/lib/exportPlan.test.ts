import { describe, expect, it } from 'vitest'
import { exportFileName, tripToJson, tripToMarkdown, type ReadyTrip } from './exportPlan'

const trip: ReadyTrip = {
  place: { id: 1, name: 'Florianópolis', displayName: 'Florianópolis, Santa Catarina, Brasil', lat: -27.5973, lon: -48.5496 },
  start: '2026-12-14',
  end: '2026-12-16',
  plan: {
    '2026-12-14': [{ id: 'a', text: 'Praia Mole' }, { id: 'b', text: 'Lagoa da Conceição' }],
    '2026-12-16': [{ id: 'c', text: 'Volver' }],
    '2026-12-30': [{ id: 'd', text: 'Fuera del viaje' }], // dates changed later: not exported
  },
}

describe('tripToMarkdown', () => {
  it('writes place, dates, map link and the plan for every day', () => {
    expect(tripToMarkdown(trip)).toBe(
      [
        '# Viaje a Florianópolis',
        '',
        '- **Destino:** Florianópolis, Santa Catarina, Brasil',
        '- **Fechas:** del lunes, 14 de diciembre al miércoles, 16 de diciembre (3 días)',
        '- **Mapa:** https://www.openstreetmap.org/?mlat=-27.5973&mlon=-48.5496#map=12/-27.5973/-48.5496',
        '',
        '## lunes, 14 de diciembre (2026-12-14)',
        '',
        '- Praia Mole',
        '- Lagoa da Conceição',
        '',
        '## martes, 15 de diciembre (2026-12-15)',
        '',
        '_Sin planes todavía._',
        '',
        '## miércoles, 16 de diciembre (2026-12-16)',
        '',
        '- Volver',
        '',
      ].join('\n'),
    )
  })

  it('says "día" for a one-day trip', () => {
    expect(tripToMarkdown({ ...trip, end: trip.start })).toContain('(1 día)')
  })
})

describe('tripToJson', () => {
  it('is valid JSON with one entry per trip day, in order', () => {
    const data = JSON.parse(tripToJson(trip))
    expect(data.place).toEqual({ name: 'Florianópolis', displayName: 'Florianópolis, Santa Catarina, Brasil', lat: -27.5973, lon: -48.5496 })
    expect(data.start).toBe('2026-12-14')
    expect(data.end).toBe('2026-12-16')
    expect(data.mapUrl).toContain('mlat=-27.5973')
    expect(data.days).toEqual([
      { date: '2026-12-14', items: ['Praia Mole', 'Lagoa da Conceição'] },
      { date: '2026-12-15', items: [] },
      { date: '2026-12-16', items: ['Volver'] },
    ])
  })
})

describe('exportFileName', () => {
  it('drops accents and spaces', () => {
    expect(exportFileName(trip, 'md')).toBe('viaje-florianopolis-2026-12-14.md')
    expect(exportFileName({ ...trip, place: { ...trip.place, name: 'São Paulo' } }, 'json')).toBe('viaje-sao-paulo-2026-12-14.json')
  })
})
