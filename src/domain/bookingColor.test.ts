import { expect, it } from 'vitest'
import { bookingColorOptions, isBookingColor, pickBookingColor } from './bookingColor'

const day = '2026-12-18'

it('validates only supported color keys', () => {
  expect(bookingColorOptions.every(isBookingColor)).toBe(true)
  expect(isBookingColor('#fff')).toBe(false)
  expect(isBookingColor('constructor')).toBe(false)
})

it('chooses among the unused colors on the selected date', () => {
  const bookings = [
    { date: day },
    { date: day, color: 'green' as const },
    { date: '2026-12-19', color: 'orange' as const },
  ]
  expect(pickBookingColor(day, bookings, 0)).toBe('orange')
  expect(pickBookingColor(day, bookings, 0.99)).toBe('yellow')
})

it('reuses a least-used color when all colors are taken', () => {
  const bookings = bookingColorOptions.map((color) => ({ date: day, color }))
  bookings.push({ date: day, color: 'blue' }, { date: day, color: 'green' })
  expect(pickBookingColor(day, bookings, 0)).toBe('orange')
})
