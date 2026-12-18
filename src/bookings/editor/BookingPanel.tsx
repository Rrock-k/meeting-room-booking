import { lazy, Suspense, useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { AutoHeight } from '@/components/AutoHeight'
import { IconButton } from '@/components/IconButton'
import type { BookingColor } from '@/domain/bookingColor'
import type { Booking, BookingDraft } from '@/domain/booking'
import type { CalendarBooking } from '../timeline/BookingCard'
import { BookingDetails } from './BookingDetails'
import { BookingForm } from './BookingForm'
import { useLastDefined } from './useLastDefined'
import styles from './BookingPanel.module.css'

export const MobilePanel = lazy(() => import('./MobilePanel'))

export type Panel = {
  original?: CalendarBooking
  draft?: BookingDraft
  error?: string
}

type Props = {
  saving: boolean
  unavailable: boolean
  panel?: Panel
  dragPreview?: BookingDraft
  now: Date
  bookings: Booking[]
  mobile: boolean
  onEdit: (booking: CalendarBooking) => void
  onChange: (value: BookingDraft) => void
  onColorChange: (color: BookingColor) => void
  onSave: () => void
  onDelete: () => void
  onClose: () => void
  onHeightChange: (height: number) => void
}

export function BookingPanel({
  panel,
  dragPreview,
  saving,
  unavailable,
  mobile,
  now,
  bookings,
  onEdit,
  onChange,
  onColorChange,
  onSave,
  onDelete,
  onClose,
  onHeightChange,
}: Props) {
  const aside = useRef<HTMLElement>(null)
  const opener = useRef<HTMLElement>(null)
  const panelKind = panel ? (panel.draft ? 'form' : 'details') : undefined
  const bookingId = panel?.original?.id
  useEffect(() => {
    const element = aside.current
    if (mobile || !element) return
    const focused = document.activeElement
    if (!panelKind) {
      if (focused === document.body || element.contains(focused)) opener.current?.focus({ preventScroll: true })
      opener.current = null
      return
    }
    if (!opener.current && focused instanceof HTMLElement && !element.contains(focused)) opener.current = focused
    element.querySelector<HTMLElement>('[data-booking-focus]')?.focus({ preventScroll: true })
  }, [bookingId, mobile, panelKind])

  const { draft, original, error } = useLastDefined(panel) ?? {}
  // A create may already be in bookings while the form is sliding out.
  const formBookings = useLastDefined(panel && !saving ? bookings : undefined) ?? bookings
  const label = draft ? (original ? 'Редактирование брони' : 'Новая бронь') : 'Детали брони'
  const content = (
    <div className={styles.content}>
      <AutoHeight>
        <div key={draft ? 'form' : 'details'} className={styles.view}>
          {draft ? (
            <BookingForm
              draft={draft}
              dragPreview={dragPreview}
              context={{ now, bookings: formBookings, original }}
              error={error}
              saving={saving}
              unavailable={unavailable}
              onChange={onChange}
              onColorChange={onColorChange}
              onCancel={onClose}
              onDelete={onDelete}
              onSave={onSave}
            />
          ) : (
            original && (
              <>
                <header>
                  <span>Детали брони</span>
                  <IconButton data-booking-focus="" aria-label="Закрыть" onClick={onClose}>
                    <X />
                  </IconButton>
                </header>
                <BookingDetails
                  booking={original}
                  now={now}
                  onDelete={onDelete}
                  onEdit={() => onEdit(original)}
                />
              </>
            )
          )}
        </div>
      </AutoHeight>
    </div>
  )

  if (mobile)
    return (
      <Suspense>
        <MobilePanel
          open={!!panel}
          variant="bottom"
          title={label}
          modal={false}
          onClose={onClose}
          onHeightChange={onHeightChange}
        >
          {content}
        </MobilePanel>
      </Suspense>
    )

  return (
    <aside ref={aside} className={styles.aside} aria-label={label} inert={!panel}>
      {content}
    </aside>
  )
}
