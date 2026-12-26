import { describe, expect, it } from 'vitest'
import { isOverdue, parseDate, relativeLabel } from './dates'

// Wednesday 14 October 2026, mid-afternoon local time. Every call gets it so results don't depend on the run date.
const now = new Date(2026, 9, 14, 15, 30)
const local = (y: number, m: number, d: number, opts: Intl.DateTimeFormatOptions) =>
  new Date(y, m - 1, d).toLocaleDateString(undefined, opts)

describe('parseDate', () => {
  it('reads relative words, case-insensitively', () => {
    expect(parseDate('today', now)).toBe('2026-10-14')
    expect(parseDate('TODAY', now)).toBe('2026-10-14')
    expect(parseDate('tomorrow', now)).toBe('2026-10-15')
    expect(parseDate('tmrw', now)).toBe('2026-10-15')
  })

  it('crosses the end of a year', () => {
    expect(parseDate('tomorrow', new Date(2026, 11, 31, 15, 30))).toBe('2027-01-01')
  })

  it('reads a weekday as the next one after today', () => {
    expect(parseDate('fri', now)).toBe('2026-10-16')
    expect(parseDate('friday', now)).toBe('2026-10-16')
    expect(parseDate('tuesday', now)).toBe('2026-10-20')
    // today's own weekday means a week later, not today
    expect(parseDate('wed', now)).toBe('2026-10-21')
    expect(parseDate('wednesday', now)).toBe('2026-10-21')
  })

  it('reads full dates and pads them', () => {
    expect(parseDate('2026-10-15', now)).toBe('2026-10-15')
    expect(parseDate('2026-2-3', now)).toBe('2026-02-03')
  })

  it('reads month and day without a year, rolling past days into next year', () => {
    expect(parseDate('10-15', now)).toBe('2026-10-15')
    expect(parseDate('oct-15', now)).toBe('2026-10-15')
    expect(parseDate('10-14', now)).toBe('2026-10-14')
    expect(parseDate('10-13', now)).toBe('2027-10-13')
    expect(parseDate('Oct-13', now)).toBe('2027-10-13')
  })

  it('returns null for dates that do not exist', () => {
    for (const w of ['2026-02-30', '2-30', '13-01', 'oct-32']) expect(parseDate(w, now), w).toBeNull()
  })

  it('returns null for ordinary labels', () => {
    for (const w of ['work', 'client-acme-q4', 'foo-12']) expect(parseDate(w, now), w).toBeNull()
  })
})

describe('relativeLabel', () => {
  it('names the days next to today', () => {
    expect(relativeLabel('2026-10-14', now)).toBe('Today')
    expect(relativeLabel('2026-10-15', now)).toBe('Tomorrow')
    expect(relativeLabel('2026-10-13', now)).toBe('Yesterday')
  })

  it('gives the weekday name for 2 to 6 days ahead', () => {
    expect(relativeLabel('2026-10-16', now)).toBe(local(2026, 10, 16, { weekday: 'long' }))
    expect(relativeLabel('2026-10-20', now)).toBe(local(2026, 10, 20, { weekday: 'long' }))
  })

  it('gives month and day from 7 days ahead, with the year only when it differs', () => {
    expect(relativeLabel('2026-10-21', now)).toBe(local(2026, 10, 21, { month: 'short', day: 'numeric' }))
    expect(relativeLabel('2027-03-05', now)).toBe(local(2027, 3, 5, { month: 'short', day: 'numeric', year: 'numeric' }))
    expect(relativeLabel('2025-12-25', now)).toBe(local(2025, 12, 25, { month: 'short', day: 'numeric', year: 'numeric' }))
  })
})

describe('isOverdue', () => {
  it('is true only before today', () => {
    expect(isOverdue('2026-10-13', now)).toBe(true)
    expect(isOverdue('2026-10-14', now)).toBe(false)
    expect(isOverdue('2026-10-15', now)).toBe(false)
  })
})
