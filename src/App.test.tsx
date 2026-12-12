import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { addDays, daysBetween, todayIso } from './lib/dates'
import { _resetThrottle } from './lib/geocode'
import { mockFetch, openMeteoDaily } from './test-utils'

const today = todayIso()
const start = addDays(today, 2)
const end = addDays(today, 4)

beforeEach(() => {
  localStorage.clear()
  _resetThrottle()
  vi.stubGlobal(
    'fetch',
    mockFetch((url) =>
      url.includes('nominatim')
        ? [200, [{ place_id: 1, name: 'Florianópolis', display_name: 'Florianópolis, Santa Catarina, Brasil', lat: '-27.59', lon: '-48.54' }]]
        : [200, openMeteoDaily(daysBetween(start, end))],
    ),
  )
})
afterEach(() => {
  cleanup() // unmount between tests (automatic only with Vitest globals on)
  vi.unstubAllGlobals()
})

describe('App', () => {
  it('search -> dates -> weather per day -> add a plan item that survives a reload', async () => {
    const { unmount } = render(<App />)
    fireEvent.change(screen.getByPlaceholderText(/Florianópolis/), { target: { value: 'Florianopolis' } })
    fireEvent.click(screen.getByRole('button', { name: 'Buscar' }))
    await screen.findByText('Florianópolis, Santa Catarina, Brasil')
    expect(screen.getByRole('link', { name: 'Ver en el mapa' }).getAttribute('href')).toBe(
      'https://www.openstreetmap.org/?mlat=-27.59&mlon=-48.54#map=12/-27.59/-48.54',
    )

    fireEvent.change(screen.getByLabelText('Ida'), { target: { value: start } })
    fireEvent.change(screen.getByLabelText('Vuelta'), { target: { value: end } })

    const first = await screen.findByTestId(`day-${start}`)
    await waitFor(() => expect(within(first).getByText('Lluvia')).toBeTruthy())
    expect(within(first).getByText('Pronóstico')).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3)

    fireEvent.change(within(first).getByLabelText(`Plan para ${start}`), { target: { value: 'Praia Mole' } })
    fireEvent.click(within(first).getByRole('button', { name: 'Agregar' }))
    expect(within(first).getByText('Praia Mole')).toBeTruthy()

    unmount()
    render(<App />)
    expect(await screen.findByText('Praia Mole')).toBeTruthy()
  })

  it('shows an error when the weather call fails', async () => {
    vi.stubGlobal('fetch', mockFetch(() => [500, { error: true, reason: 'boom' }]))
    localStorage.setItem(
      'trip-helper-brasil:trip:v1',
      JSON.stringify({ place: { id: 1, name: 'X', displayName: 'X', lat: 1, lon: 1 }, start, end, plan: {} }),
    )
    render(<App />)
    expect(await screen.findByText(/No pude traer el clima/)).toBeTruthy()
  })

  it('downloads the plan as Markdown and JSON', () => {
    localStorage.setItem(
      'trip-helper-brasil:trip:v1',
      JSON.stringify({
        place: { id: 1, name: 'Florianópolis', displayName: 'Florianópolis, Brasil', lat: -27.59, lon: -48.54 },
        start,
        end,
        plan: { [start]: [{ id: 'a', text: 'Praia Mole' }] },
      }),
    )
    // jsdom has no real downloads: record what would be saved instead.
    const files: string[] = []
    vi.stubGlobal('Blob', class {
      constructor(parts: string[]) {
        files.push(parts.join(''))
      }
    })
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = () => 'blob:fake'
      static revokeObjectURL = () => {}
    })
    const names: string[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Descargar plan (Markdown)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Descargar plan (JSON)' }))

    expect(names).toEqual([`viaje-florianopolis-${start}.md`, `viaje-florianopolis-${start}.json`])
    expect(files[0]).toContain('- Praia Mole')
    expect(JSON.parse(files[1]).days[0]).toEqual({ date: start, items: ['Praia Mole'] })
    click.mockRestore()
  })
})
