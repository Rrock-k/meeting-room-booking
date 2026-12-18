import { describe, expect, it } from 'vitest'
import {
  type Booking,
  type BookingDraft,
  canModifyBooking,
  getAvailableEndTimes,
  getAvailableStartTimes,
  validateBooking,
} from './booking'

const date = '2026-12-18'
const now = new Date(2026, 11, 18, 8, 45)
const context = { now, bookings: [] }
const draft: BookingDraft = { date, start: '10:00', end: '11:00' }
const meeting: Booking = { ...draft, id: '1' }

describe('validateBooking', () => {
  it.each([
    ['09:00', '09:30'],
    ['09:15', '10:05'],
    ['16:00', '18:00'],
    ['17:30', '18:00'],
  ])('accepts %s–%s without a title', (start, end) => {
    expect(validateBooking({ date, start, end }, context)).toBeNull()
  })

  it.each([
    ['9:00', '10:00', 'invalid-start'],
    ['10:00', '10:60', 'invalid-end'],
    ['08:55', '10:00', 'outside-working-hours'],
    ['17:00', '18:05', 'outside-working-hours'],
    ['10:00', '10:00', 'invalid-order'],
    ['10:00', '09:55', 'invalid-order'],
    ['10:00', '10:29', 'too-short'],
    ['10:00', '12:01', 'too-long'],
    ['10:01', '11:00', 'invalid-step'],
    ['10:00', '11:01', 'invalid-step'],
  ])('rejects %s–%s with %s', (start, end, error) => {
    expect(validateBooking({ date, start, end }, context)).toBe(error)
  })

  it('rejects nonexistent dates', () => {
    expect(validateBooking({ ...draft, date: '2027-02-29' }, context)).toBe('invalid-date')
  })

  it('compares the local date and time, including fractions of a minute', () => {
    const atStart = new Date(2026, 11, 18, 10)
    expect(validateBooking(draft, { ...context, now: atStart })).toBeNull()
    const justAfter = new Date(atStart.getTime() + 1)
    expect(validateBooking(draft, { ...context, now: justAfter })).toBe('in-past')
    expect(validateBooking({ ...draft, date: '2026-12-17' }, context)).toBe('in-past')
    const tonight = { ...context, now: new Date(2026, 11, 18, 23, 59) }
    expect(validateBooking({ ...draft, date: '2026-12-19' }, tonight)).toBeNull()
  })
})

describe('conflicts', () => {
  const busy = { now, bookings: [meeting] }

  it.each([
    ['09:30', '10:05'],
    ['10:55', '11:30'],
    ['10:15', '10:45'],
    ['09:30', '11:30'],
    ['10:00', '11:00'],
  ])('detects overlap with %s–%s', (start, end) => {
    expect(validateBooking({ date, start, end }, busy)).toBe('conflict')
  })

  it.each([['09:30', '10:00'], ['11:00', '11:30']])('allows adjacency at %s–%s', (start, end) => {
    expect(validateBooking({ date, start, end }, busy)).toBeNull()
  })

  it('ignores the same time on other dates', () => {
    expect(validateBooking({ ...draft, date: '2026-12-19' }, busy)).toBeNull()
  })

  it('excludes only the edited booking', () => {
    const next = { ...meeting, id: '2', start: '11:00', end: '12:00' }
    const editing = { now, bookings: [meeting, next], original: meeting }
    expect(validateBooking({ ...draft, title: 'Review' }, editing)).toBeNull()
    expect(validateBooking({ ...draft, end: '11:05' }, editing)).toBe('conflict')
  })
})

describe('editing and deleting', () => {
  it.each([
    [new Date(2026, 11, 18, 9, 59, 59), true],
    [new Date(2026, 11, 18, 10), false],
    [new Date(2026, 11, 18, 10, 30), false],
    [new Date(2026, 11, 18, 11), false],
    [new Date(2026, 11, 19, 8), false],
  ] as const)('checks the original start at %s', (now, allowed) => {
    expect(canModifyBooking(meeting, now)).toBe(allowed)
  })

  it('blocks rescheduling a booking that started while the editor was open', () => {
    const editing = { now: new Date(2026, 11, 18, 10, 1), bookings: [], original: meeting }
    expect(validateBooking({ ...draft, date: '2026-12-19' }, editing)).toBe('already-started')
  })

  it('checks the new start even when the original booking is still editable', () => {
    const editing = { now: new Date(2026, 11, 18, 9, 30), bookings: [meeting], original: meeting }
    expect(validateBooking({ ...draft, start: '09:00' }, editing)).toBe('in-past')
  })
})

describe('available times', () => {
  it('reserves at least 30 minutes and skips past starts', () => {
    const late = { ...context, now: new Date(2026, 11, 18, 17, 20, 1) }
    expect(getAvailableStartTimes(date, late)).toEqual(['17:25', '17:30'])
    expect(getAvailableStartTimes('2026-12-17', late)).toEqual([])
    expect(getAvailableStartTimes('2026-12-19', late)[0]).toBe('09:00')
    expect(getAvailableEndTimes(date, '17:30', late)).toEqual(['18:00'])
    expect(getAvailableEndTimes(date, '17:35', late)).toEqual([])
  })

  it('offers only intervals that fit before and after the next booking', () => {
    const busy = { now, bookings: [meeting] }
    const starts = getAvailableStartTimes(date, busy)
    expect(starts).toContain('09:30')
    expect(starts).not.toContain('09:35')
    expect(starts).not.toContain('10:55')
    expect(starts).toContain('11:00')
    expect(getAvailableEndTimes(date, '09:25', busy)).toEqual(['09:55', '10:00'])
    expect(getAvailableEndTimes(date, '10:00', busy)).toEqual([])
  })

  it('allows the current slot when editing and caps duration at two hours', () => {
    const editing = { now, bookings: [meeting], original: meeting }
    expect(getAvailableStartTimes(date, editing)).toContain('10:00')
    const ends = getAvailableEndTimes(date, '10:00', editing)
    expect(ends[0]).toBe('10:30')
    expect(ends.at(-1)).toBe('12:00')
  })

  it('returns no options for an incomplete start or an impossible day', () => {
    expect(getAvailableEndTimes(date, '', context)).toEqual([])
    expect(getAvailableStartTimes('2027-02-29', context)).toEqual([])
  })

  it('leaves no options once the last possible start has passed', () => {
    const afterLastStart = { ...context, now: new Date(2026, 11, 18, 17, 30, 1) }
    expect(getAvailableStartTimes(date, afterLastStart)).toEqual([])
    expect(getAvailableEndTimes(date, '17:30', afterLastStart)).toEqual([])
  })

  it('offers no starts on a fully booked day', () => {
    const bookings = [
      ['09:00', '11:00'],
      ['11:00', '13:00'],
      ['13:00', '15:00'],
      ['15:00', '17:00'],
      ['17:00', '18:00'],
    ] as const
    const fullDay = bookings.map(([start, end]) => ({ id: start, date, start, end }))
    expect(getAvailableStartTimes(date, { now, bookings: fullDay })).toEqual([])
  })
})
