import type { BookingColor } from './bookingColor'
import { formatTime, isValidDate, parseTime } from './time'

export type BookingDraft = {
  date: string
  start: string
  end: string
  title?: string
  color?: BookingColor
}

export type Booking = BookingDraft & { id: string }

export type BookingContext = {
  now: Date
  bookings: readonly Booking[]
  original?: Booking
}

export const bookingRules = {
  OPENS_AT: 9 * 60,
  CLOSES_AT: 18 * 60,
  MIN_DURATION: 30,
  MAX_DURATION: 120,
  TIME_STEP: 5,
} as const

const { OPENS_AT, CLOSES_AT, MIN_DURATION, MAX_DURATION, TIME_STEP } = bookingRules

export type BookingError =
  | 'invalid-date'
  | 'invalid-start'
  | 'invalid-end'
  | 'invalid-order'
  | 'outside-working-hours'
  | 'too-short'
  | 'too-long'
  | 'invalid-step'
  | 'in-past'
  | 'already-started'
  | 'conflict'

function localStart({ date, start }: BookingDraft): Date {
  return new Date(`${date}T${start}`)
}

export function canModifyBooking(booking: Booking, now: Date): boolean {
  return localStart(booking) > now
}

export function validateBooking(
  draft: BookingDraft,
  { now, bookings, original }: BookingContext,
): BookingError | null {
  if (original && !canModifyBooking(original, now)) return 'already-started'
  if (!isValidDate(draft.date)) return 'invalid-date'

  const start = parseTime(draft.start)
  const end = parseTime(draft.end)
  if (start === null) return 'invalid-start'
  if (end === null) return 'invalid-end'
  if (start >= end) return 'invalid-order'
  if (start < OPENS_AT || end > CLOSES_AT) return 'outside-working-hours'
  if (end - start < MIN_DURATION) return 'too-short'
  if (end - start > MAX_DURATION) return 'too-long'
  if (start % TIME_STEP !== 0 || end % TIME_STEP !== 0) return 'invalid-step'
  if (localStart(draft) < now) return 'in-past'

  // Fixed-width HH:mm values sort chronologically. Adjacent intervals are allowed.
  const overlaps = bookings.some((booking) =>
    booking.id !== original?.id &&
    booking.date === draft.date &&
    booking.start < draft.end &&
    draft.start < booking.end,
  )

  return overlaps ? 'conflict' : null
}

export function getAvailableStartTimes(date: string, context: BookingContext): string[] {
  const starts: string[] = []

  // Any valid booking can be shortened to the minimum duration without a conflict.
  for (let minute = OPENS_AT; minute <= CLOSES_AT - MIN_DURATION; minute += TIME_STEP) {
    const start = formatTime(minute)
    const end = formatTime(minute + MIN_DURATION)
    if (validateBooking({ date, start, end }, context) === null) starts.push(start)
  }

  return starts
}

export function getAvailableEndTimes(
  date: string,
  start: string,
  context: BookingContext,
): string[] {
  const from = parseTime(start)
  if (from === null) return []

  const ends: string[] = []
  const latest = Math.min(from + MAX_DURATION, CLOSES_AT)
  for (let minute = from + MIN_DURATION; minute <= latest; minute += TIME_STEP) {
    const end = formatTime(minute)
    if (validateBooking({ date, start, end }, context) === null) ends.push(end)
  }

  return ends
}
