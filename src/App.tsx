import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { DayCard } from './components/DayCard'
import { daysBetween, formatDayEs, todayIso, validateRange } from './lib/dates'
import { exportFileName, tripToJson, tripToMarkdown, type ReadyTrip } from './lib/exportPlan'
import { searchPlaces, type Place } from './lib/geocode'
import { osmMapUrl } from './lib/map'
import { loadTrip, newId, saveTrip, type Trip } from './lib/storage'
import { fetchTripWeather, type TripWeather } from './lib/weather'

// Download a text as a file: wrap it in a Blob, point a temporary <a download> at it, click it.
function download(text: string, fileName: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url) // free the memory; the click already started the download
}

type Status<T> = { state: 'idle' } | { state: 'loading' } | { state: 'error'; message: string } | { state: 'done'; data: T }

export default function App() {
  const today = todayIso()
  const [trip, setTrip] = useState<Trip>(loadTrip)
  const [query, setQuery] = useState(trip.place?.name ?? '')
  const [search, setSearch] = useState<Status<Place[]>>({ state: 'idle' })
  // The last weather answer, tagged with what it was asked for (place + dates).
  const [answer, setAnswer] = useState<{ key: string; result: Status<TripWeather> } | null>(null)

  // Save on every change, so a reload keeps everything.
  useEffect(() => saveTrip(trip), [trip])

  const rangeError = validateRange(trip.start, trip.end, today)
  const days = useMemo(() => (rangeError ? [] : daysBetween(trip.start, trip.end)), [rangeError, trip.start, trip.end])
  const lat = trip.place?.lat
  const lon = trip.place?.lon

  // What we need weather for right now; null = nothing to ask yet.
  const weatherKey = lat !== undefined && lon !== undefined && days.length > 0 ? `${lat},${lon},${trip.start},${trip.end}` : null

  // Fetch weather whenever place or dates change (and are valid).
  useEffect(() => {
    if (weatherKey === null || lat === undefined || lon === undefined) return
    let cancelled = false // ignore an old answer that arrives after the user changed something
    fetchTripWeather(lat, lon, days, today)
      .then((data) => !cancelled && setAnswer({ key: weatherKey, result: { state: 'done', data } }))
      .catch((e: Error) => !cancelled && setAnswer({ key: weatherKey, result: { state: 'error', message: e.message } }))
    return () => {
      cancelled = true
    }
  }, [weatherKey, lat, lon, days, today])

  // "Loading" is derived: we want an answer for weatherKey and don't have it yet.
  const weather: Status<TripWeather> =
    weatherKey === null ? { state: 'idle' } : answer?.key === weatherKey ? answer.result : { state: 'loading' }

  async function onSearch(e: FormEvent) {
    e.preventDefault()
    if (!query.trim()) return
    setSearch({ state: 'loading' })
    try {
      const places = await searchPlaces(query)
      setSearch({ state: 'done', data: places })
      if (places.length > 0) setTrip((t) => ({ ...t, place: places[0] }))
    } catch (err) {
      setSearch({ state: 'error', message: (err as Error).message })
    }
  }

  const setPlan = (date: string, fn: (items: Trip['plan'][string]) => Trip['plan'][string]) =>
    setTrip((t) => ({ ...t, plan: { ...t.plan, [date]: fn(t.plan[date] ?? []) } }))

  const w = weather.state === 'done' ? weather.data : null
  // Exportable only with a place and valid dates.
  const ready: ReadyTrip | null = trip.place && days.length > 0 ? { ...trip, place: trip.place } : null

  return (
    <main>
      <header>
        <h1>Trip helper Brasil</h1>
        <p className="muted">Elegí un lugar y las fechas. Te muestro el clima de cada día y armás el plan.</p>
      </header>

      <section className="panel">
        <form onSubmit={onSearch} className="row">
          <label className="grow">
            Lugar en Brasil
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ej: Florianópolis" />
          </label>
          <button type="submit" disabled={search.state === 'loading'}>
            {search.state === 'loading' ? 'Buscando…' : 'Buscar'}
          </button>
        </form>

        {search.state === 'error' && <p className="error">{search.message}</p>}
        {search.state === 'done' && search.data.length === 0 && (
          <p className="error">No encontré ese lugar en Brasil. Probá con otro nombre.</p>
        )}
        {search.state === 'done' && search.data.length > 1 && (
          <fieldset className="results">
            <legend>¿Cuál de estos?</legend>
            {search.data.map((p) => (
              <label key={p.id}>
                <input
                  type="radio"
                  name="place"
                  checked={trip.place?.id === p.id}
                  onChange={() => setTrip((t) => ({ ...t, place: p }))}
                />
                {p.displayName}
              </label>
            ))}
          </fieldset>
        )}
        {trip.place && (
          <p className="chosen">
            Destino: <strong>{trip.place.displayName}</strong>{' '}
            <span className="muted">
              ({trip.place.lat.toFixed(3)}, {trip.place.lon.toFixed(3)})
            </span>{' '}
            <a href={osmMapUrl(trip.place.lat, trip.place.lon)} target="_blank" rel="noreferrer">
              Ver en el mapa
            </a>
          </p>
        )}

        <div className="row">
          <label>
            Ida
            <input
              type="date"
              value={trip.start}
              min={today}
              onChange={(e) => setTrip((t) => ({ ...t, start: e.target.value }))}
            />
          </label>
          <label>
            Vuelta
            <input
              type="date"
              value={trip.end}
              min={trip.start || today}
              onChange={(e) => setTrip((t) => ({ ...t, end: e.target.value }))}
            />
          </label>
        </div>
        {(trip.start || trip.end) && rangeError && <p className="error">{rangeError}</p>}
      </section>

      {!trip.place && <p className="muted">Buscá un lugar para empezar.</p>}

      {weather.state === 'error' && <p className="error">No pude traer el clima: {weather.message}</p>}
      {w?.usedLastYear && (
        <p className="note">
          El pronóstico llega hasta el {formatDayEs(w.lastForecastDay)}. Para los días siguientes te muestro el clima
          que hubo el mismo día del año pasado, como referencia (no es un pronóstico). A medida que se acerque la fecha
          vas a ver el pronóstico real.
        </p>
      )}

      {ready && (
        <div className="row export">
          <button type="button" onClick={() => download(tripToMarkdown(ready), exportFileName(ready, 'md'), 'text/markdown')}>
            Descargar plan (Markdown)
          </button>
          <button type="button" onClick={() => download(tripToJson(ready), exportFileName(ready, 'json'), 'application/json')}>
            Descargar plan (JSON)
          </button>
        </div>
      )}

      {trip.place && days.length > 0 && (
        <ol className="days">
          {days.map((d) => (
            <DayCard
              key={d}
              date={d}
              weather={w?.byDate[d]}
              weatherLoading={weather.state === 'loading'}
              items={trip.plan[d] ?? []}
              onAdd={(text) => setPlan(d, (items) => [...items, { id: newId(), text }])}
              onRemove={(id) => setPlan(d, (items) => items.filter((i) => i.id !== id))}
            />
          ))}
        </ol>
      )}

      <footer className="muted">
        Clima: <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0). Lugares: ©{' '}
        <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, vía Nominatim. Tu plan se guarda
        solo en este navegador.
      </footer>
    </main>
  )
}
