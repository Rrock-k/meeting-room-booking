import { useLayoutEffect, useRef } from 'react'
import { validateBooking } from '@/domain/booking'
import { defaultBookingColor } from '@/domain/bookingColor'
import palette from '../BookingPalette.module.css'
import { dayLabel } from '../dates'
import { block } from './interval'
import { useDraftDrag, type DraftOptions } from './useDraftDrag'
import styles from './DraftCard.module.css'

export function DraftCard(options: DraftOptions) {
  const { draft, days, context, scroll, disabled, bottomInset = 0 } = options
  const { controls, value, dragging } = useDraftDrag(options)
  const card = useRef<HTMLDivElement>(null)
  const issue = validateBooking(value, context)
  const index = days.indexOf(value.date)
  const columnWidth = 100 / days.length
  // Keep the competing meeting visible beside the overlapping draft.
  const conflict = issue === 'conflict'
  const split = conflict && !dragging
  const range = `${value.start} – ${value.end}`
  const reason = issue === 'conflict' ? 'Уже занято' : 'Недоступно'

  useLayoutEffect(() => {
    const viewport = scroll.current
    const element = card.current
    if (dragging || !element || !viewport) return
    const reveal = () => {
      const rect = element.getBoundingClientRect()
      const { top, bottom } = viewport.getBoundingClientRect()
      const visibleBottom = bottom - bottomInset
      if (rect.top < top + 18) viewport.scrollTop += rect.top - top - 18
      else if (rect.bottom > visibleBottom - 18) viewport.scrollTop += rect.bottom - visibleBottom + 18
    }
    reveal()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(reveal)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [dragging, scroll, bottomInset, draft.date, draft.start, draft.end])

  if (index < 0) return null
  return (
    <div
      ref={card}
      className={`${styles.card} ${palette.palette}`}
      data-color={value.color ?? defaultBookingColor}
      data-booking-draft=""
      data-blocked={!!issue}
      data-conflict={conflict || undefined}
      data-dragging={dragging}
      onContextMenu={(event) => event.preventDefault()}
      style={{
        ...block(value),
        left: `${columnWidth * index + (split ? columnWidth / 2 : 0)}%`,
        width: `${split ? columnWidth / 2 : columnWidth}%`,
      }}
    >
      <button
        {...controls('move')}
        className={styles.body}
        aria-label={`Переместить бронь, ${range}`}
        title="Перетащите или используйте клавиши со стрелками"
      >
        <strong>{value.title || 'Без названия'}</strong>
        <span>{range}</span>
      </button>
      {!disabled && (
        <>
          <button
            {...controls('start')}
            className={styles.start}
            aria-label={`Сдвинуть начало, ${value.start}`}
            title="Изменить время начала"
          />
          <button
            {...controls('end')}
            className={styles.end}
            aria-label={`Сдвинуть окончание, ${value.end}`}
            title="Изменить время окончания"
          />
        </>
      )}
      <span role="status" className={dragging ? styles.hint : 'sr-only'}>
        {dragging
          ? issue
            ? reason
            : range
          : `${dayLabel(value.date, { dateStyle: 'medium' })}, ${range}${issue ? ` · ${reason}` : ''}`}
      </span>
    </div>
  )
}
