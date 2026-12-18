import styles from './BookingDetails.module.css'
import fields from './BookingFields.module.css'
import { CalendarDays, Clock3, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { canModifyBooking, type Booking } from '@/domain/booking'
import { dayLabel } from '../dates'

type Props = { booking: Booking; now: Date; onEdit: () => void; onDelete: () => void }

export function BookingDetails({ booking, now, onEdit, onDelete }: Props) {
  return (
    <div>
      <h2 className={styles.title}>{booking.title || 'Без названия'}</h2>
      <div className={styles.property}>
        <CalendarDays />
        {dayLabel(booking.date, { dateStyle: 'full' })}
      </div>
      <div className={styles.property}>
        <Clock3 />
        {booking.start} – {booking.end}
      </div>
      {canModifyBooking(booking, now) ? (
        <footer className={fields.actions}>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Удалить бронь"
            className={fields.delete}
            onClick={onDelete}
          >
            <Trash2 />
          </Button>
          <Button variant="outline" onClick={onEdit}>
            <Pencil />
            Редактировать
          </Button>
        </footer>
      ) : (
        <p className={styles.readOnly}>Встреча уже началась. Бронь можно только просмотреть.</p>
      )}
    </div>
  )
}
