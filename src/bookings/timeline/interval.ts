import { bookingRules, validateBooking, type BookingContext, type BookingDraft } from '@/domain/booking'
import { formatTime, parseTime } from '@/domain/time'

const { OPENS_AT, CLOSES_AT, MIN_DURATION, MAX_DURATION, TIME_STEP } = bookingRules
export const DAY_MINUTES = CLOSES_AT - OPENS_AT
export const hours = Array.from({ length: DAY_MINUTES / 60 + 1 }, (_, i) => OPENS_AT + i * 60)
export const position = (minute: number) => `${(100 * (minute - OPENS_AT)) / DAY_MINUTES}%`

export function block({ start, end }: BookingDraft) {
  const from = parseTime(start)!
  const duration = parseTime(end)! - from
  return { top: position(from), height: `calc(${(100 * duration) / DAY_MINUTES}% - 2px)` }
}

export type DraftPart = 'move' | 'start' | 'end'

export function adjustDraft(
  draft: BookingDraft,
  context: BookingContext,
  part: DraftPart,
  minutes: number,
  date = draft.date,
): BookingDraft {
  const delta = Math.round(minutes / TIME_STEP) * TIME_STEP
  const start = parseTime(draft.start)!
  const end = parseTime(draft.end)!
  if (part === 'move') {
    // A draft may overlap another booking until the user chooses a free interval.
    const duration = end - start
    const from = Math.max(OPENS_AT, Math.min(start + delta, CLOSES_AT - duration))
    return { ...draft, date, start: formatTime(from), end: formatTime(from + duration) }
  }

  // Keep the opposite edge fixed and respect hard time limits, but allow overlaps.
  const wanted = end - start + (part === 'start' ? -delta : delta)
  const duration = Math.min(MAX_DURATION, Math.max(MIN_DURATION, wanted))
  for (let size = duration; size >= MIN_DURATION; size -= TIME_STEP) {
    const candidate =
      part === 'start'
        ? { ...draft, start: formatTime(end - size) }
        : { ...draft, end: formatTime(start + size) }
    const issue = validateBooking(candidate, context)
    if (!issue || issue === 'conflict') return candidate
  }
  return draft
}
