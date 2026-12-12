import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, sameDayLastYear, splitByForecastWindow, todayIso, validateRange } from './dates'

describe('daysBetween', () => {
  it('includes both ends', () => {
    expect(daysBetween('2027-01-30', '2027-02-02')).toEqual(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02'])
  })
  it('one-day trip', () => {
    expect(daysBetween('2027-03-01', '2027-03-01')).toEqual(['2027-03-01'])
  })
  it('crosses a leap day and a year end', () => {
    expect(daysBetween('2028-02-28', '2028-03-01')).toEqual(['2028-02-28', '2028-02-29', '2028-03-01'])
    expect(daysBetween('2026-12-31', '2027-01-01')).toEqual(['2026-12-31', '2027-01-01'])
  })
  it('empty when end is before start', () => {
    expect(daysBetween('2027-01-05', '2027-01-01')).toEqual([])
  })
})

describe('todayIso / addDays', () => {
  it('uses local date parts', () => {
    expect(todayIso(new Date(2026, 11, 12, 23, 59))).toBe('2026-12-12')
  })
  it('adds across months', () => {
    expect(addDays('2026-12-27', 6)).toBe('2027-01-02')
  })
})

describe('validateRange', () => {
  const today = '2026-12-12'
  it('accepts a normal trip', () => {
    expect(validateRange('2026-12-20', '2026-12-27', today)).toBeNull()
  })
  it('asks for both dates', () => {
    expect(validateRange('', '2026-12-27', today)).toMatch(/Elegí/)
  })
  it('rejects past start, reversed range, too long, too far', () => {
    expect(validateRange('2026-12-01', '2026-12-27', today)).toMatch(/pasó/)
    expect(validateRange('2026-12-27', '2026-12-20', today)).toMatch(/antes/)
    expect(validateRange('2026-12-20', '2027-02-20', today)).toMatch(/30 días/)
    expect(validateRange('2027-12-20', '2027-12-22', today)).toMatch(/un año/)
  })
  it('rejects impossible dates', () => {
    expect(validateRange('2027-02-30', '2027-03-02', today)).toMatch(/válida/)
  })
})

describe('sameDayLastYear', () => {
  it('shifts one year', () => {
    expect(sameDayLastYear('2027-02-01')).toBe('2026-02-01')
  })
  it('Feb 29 becomes Feb 28', () => {
    expect(sameDayLastYear('2028-02-29')).toBe('2027-02-28')
  })
})

describe('splitByForecastWindow (out-of-range handling)', () => {
  const today = '2026-12-12' // window = Dec 12..Dec 27 (16 days)
  it('all inside the window', () => {
    const r = splitByForecastWindow(daysBetween('2026-12-20', '2026-12-27'), today)
    expect(r.forecast).toHaveLength(8)
    expect(r.beyond).toEqual([])
    expect(r.lastForecastDay).toBe('2026-12-27')
  })
  it('straddles the edge', () => {
    const r = splitByForecastWindow(daysBetween('2026-12-26', '2026-12-29'), today)
    expect(r.forecast).toEqual(['2026-12-26', '2026-12-27'])
    expect(r.beyond).toEqual(['2026-12-28', '2026-12-29'])
  })
  it('all beyond', () => {
    const r = splitByForecastWindow(daysBetween('2027-02-01', '2027-02-03'), today)
    expect(r.forecast).toEqual([])
    expect(r.beyond).toHaveLength(3)
  })
})
