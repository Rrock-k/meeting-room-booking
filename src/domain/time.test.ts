import { describe, expect, it } from 'vitest'
import { formatTime, isValidDate, parseTime } from './time'

describe('isValidDate', () => {
  it.each(['2026-12-31', '2028-02-29', '2000-02-29'])('accepts %s', (date) => {
    expect(isValidDate(date)).toBe(true)
  })

  it.each([
    '', '2026-1-01', '2026-01-1', '2026-01-01T00:00', '2026-13-01',
    '2026-04-31', '2026-02-29', '2100-02-29', '0000-01-01',
  ])('rejects %s', (date) => {
    expect(isValidDate(date)).toBe(false)
  })
})

describe('time of day', () => {
  it.each([
    ['00:00', 0],
    ['09:05', 545],
    ['18:00', 1080],
    ['23:59', 1439],
  ] as const)('converts %s to minutes and back', (time, minutes) => {
    expect(parseTime(time)).toBe(minutes)
    expect(formatTime(minutes)).toBe(time)
  })

  it.each(['', '9:00', '09:0', '24:00', '10:60', '09:00:00', ' 09:05', 'ab:cd'])(
    'rejects %s',
    (time) => {
      expect(parseTime(time)).toBeNull()
    },
  )

  it.each([-1, 0.5, 1440])('rejects minutes outside the time format: %s', (minutes) => {
    expect(() => formatTime(minutes)).toThrow(RangeError)
  })
})
