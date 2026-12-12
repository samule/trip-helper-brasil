import { useState, type FormEvent } from 'react'
import { formatDayEs } from '../lib/dates'
import { describeCode, type DayWeather } from '../lib/weather'
import type { PlanItem } from '../lib/storage'

type Props = {
  date: string
  weather: DayWeather | undefined
  weatherLoading: boolean
  items: PlanItem[]
  onAdd: (text: string) => void
  onRemove: (id: string) => void
}

const fmt = (n: number | null, unit: string) => (n === null ? '–' : `${Math.round(n)}${unit}`)

function WeatherLine({ weather, loading }: { weather: DayWeather | undefined; loading: boolean }) {
  if (loading) return <p className="weather muted">Cargando clima…</p>
  if (!weather) return <p className="weather muted">Sin datos de clima para este día.</p>
  const lastYear = weather.source === 'last-year'
  return (
    <div className="weather">
      <span className={lastYear ? 'badge badge-ref' : 'badge'}>
        {lastYear ? `Referencia: ${weather.sourceDate.slice(0, 4)}` : 'Pronóstico'}
      </span>
      <strong>{describeCode(weather.code)}</strong>
      <span>
        {fmt(weather.tMin, '°')} / {fmt(weather.tMax, '°C')}
      </span>
      <span>
        Precip. {fmt(weather.precipMm, ' mm')}
        {weather.precipProb !== null && ` (${weather.precipProb}%)`}
      </span>
    </div>
  )
}

export function DayCard({ date, weather, weatherLoading, items, onAdd, onRemove }: Props) {
  const [text, setText] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    onAdd(text.trim())
    setText('')
  }

  return (
    <li className="day" data-testid={`day-${date}`}>
      <h3>{formatDayEs(date)}</h3>
      <WeatherLine weather={weather} loading={weatherLoading} />
      {items.length > 0 && (
        <ul className="plan">
          {items.map((it) => (
            <li key={it.id}>
              <span>{it.text}</span>
              <button type="button" className="link" onClick={() => onRemove(it.id)} aria-label={`Borrar ${it.text}`}>
                Borrar
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="add">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Agregá un plan (ej: Praia Mole a la mañana)"
          aria-label={`Plan para ${date}`}
        />
        <button type="submit">Agregar</button>
      </form>
    </li>
  )
}
