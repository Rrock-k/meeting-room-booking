import type { Booking, BookingDraft } from '@/domain/booking'
import { defaultBookingColor } from '@/domain/bookingColor'
import palette from '../BookingPalette.module.css'
import { parseTime } from '@/domain/time'
import { block } from './interval'
import styles from './BookingCard.module.css'

export type CalendarBooking = Booking

type Props = {
  booking: CalendarBooking
  active: boolean
  past: boolean
  onOpen: (detail: number) => void
}

export function BookingCard({ booking, active, past, onOpen }: Props) {
  const { title, start, end, color } = booking
  return (
    <button
      className={`${styles.booking} ${palette.palette}`}
      data-booking-card=""
      data-color={color ?? defaultBookingColor}
      data-active={active}
      data-past={past}
      data-compact={parseTime(end)! - parseTime(start)! < 45}
      style={block(booking)}
      onClick={(event) => onOpen(event.detail)}
      title={`${title || 'Без названия'} · ${start}–${end}`}
    >
      <strong>{title || 'Без названия'}</strong>
      <span>
        {start} – {end}
      </span>
    </button>
  )
}

export function SlotPreview({ draft }: { draft: BookingDraft }) {
  return (
    <div data-preview="" className={`${styles.booking} ${styles.draft} ${palette.palette}`} data-color={draft.color ?? defaultBookingColor} style={block(draft)}>
      <strong>Без названия</strong>
      <span>
        {draft.start} – {draft.end}
      </span>
    </div>
  )
}
