import { bookingRules, type BookingDraft } from '@/domain/booking'
import { parseTime } from '@/domain/time'
import { dateKey, localDay } from '../dates'
import { BookingCard, SlotPreview, type CalendarBooking } from './BookingCard'
import { hours, position } from './interval'
import { useSlotSelection } from './useSlotSelection'
import type { PanPhase } from './useTimelineScroll'
import styles from './DayTimeline.module.css'

type Props = {
  date: string
  now: Date
  bookings: CalendarBooking[]
  selected?: string
  onOpen?: (booking: CalendarBooking) => void
  onDraft?: (draft: BookingDraft) => void
  onPan?: (distance: number, phase: PanPhase) => void
}

export function DayTimeline({ date, now, bookings, selected, onOpen, onDraft, onPan }: Props) {
  const today = dateKey(now)
  const clock = now.getHours() * 60 + now.getMinutes()
  const past = date < today || (date === today && clock >= bookingRules.CLOSES_AT)
  const showNow = date === today && clock >= bookingRules.OPENS_AT && clock < bookingRules.CLOSES_AT
  const { handlers, preview, allowClick } = useSlotSelection({
    date,
    past,
    context: { now, bookings },
    onDraft,
    onPan,
  })
  return (
    <div
      {...handlers}
      className={styles.dayColumn}
      data-weekend={localDay(date).getDay() % 6 === 0}
      data-bookable={!past && !!onDraft}
      onContextMenu={(event) => event.preventDefault()}
    >
      {hours.map((hour) => (
        <div key={hour} className={styles.rule} style={{ top: position(hour) }} />
      ))}
      {(past || showNow) && (
        <div aria-hidden="true" data-past-time="" className={styles.past} style={{ height: past ? '100%' : position(clock) }} />
      )}
      {bookings.map((booking) => (
        <BookingCard
          key={booking.id}
          booking={booking}
          active={selected === booking.id}
          past={past || (showNow && parseTime(booking.end)! <= clock)}
          onOpen={(detail) => {
            if (allowClick(detail)) onOpen?.(booking)
          }}
        />
      ))}
      {showNow && <div className={styles.nowLine} style={{ top: position(clock) }} />}
      {preview && <SlotPreview draft={preview} />}
    </div>
  )
}
