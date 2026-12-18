import { expect, it } from 'vitest'
import { adjustDraft } from './interval'

const date = '2026-12-18'
const draft = { date, start: '12:00', end: '13:00', title: 'Planning' }
const original = { ...draft, id: '1' }
const context = {
  now: new Date(2026, 11, 18, 11, 20),
  original,
  bookings: [original, { id: '2', date, start: '13:30', end: '14:00' }],
}

it('moves in five-minute steps through its original slot up to a touching boundary', () => {
  expect(adjustDraft(draft, context, 'move', 29)).toEqual({ ...draft, start: '12:30', end: '13:30' })
})
it('keeps the title and duration when moving between days, clamped to business hours', () => {
  const tomorrow = '2026-12-19'
  expect(adjustDraft(draft, context, 'move', -400, tomorrow)).toEqual({
    ...draft,
    date: tomorrow,
    start: '09:00',
    end: '10:00',
  })
  expect(adjustDraft(draft, context, 'move', 400)).toEqual({ ...draft, start: '17:00', end: '18:00' })
})
it.each([
  ['start', -100, '11:20', '13:00'],
  ['end', 100, '12:00', '14:00'],
  ['start', 80, '12:30', '13:00'],
  ['end', -90, '12:00', '12:30'],
] as const)('resizes %s by %i minutes within hard time limits', (part, delta, start, end) => {
  expect(adjustDraft(draft, context, part, delta)).toEqual({ ...draft, start, end })
})
it('limits resizing at either edge to two hours', () => {
  const free = { ...context, bookings: [], now: new Date(2026, 11, 17) }
  expect(adjustDraft(draft, free, 'start', -200).start).toBe('11:00')
  expect(adjustDraft(draft, free, 'end', 200).end).toBe('14:00')
})
