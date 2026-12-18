import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { CircleAlert } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import { bookingRules, type BookingDraft } from '@/domain/booking'
import { formatTime } from '@/domain/time'
import { dateKey, dayLabel, localDay } from '../dates'
import type { CalendarBooking } from './BookingCard'
import { DayTimeline } from './DayTimeline'
import { DraftCard } from './DraftCard'
import { MonthStrip } from './MonthStrip'
import { hours, position } from './interval'
import { SCROLL_DURATION, useTimelineScroll } from './useTimelineScroll'
import styles from './Schedule.module.css'

type Props = {
  days: string[]
  now: Date
  bookings: CalendarBooking[]
  adjacent?: { before: string[]; after: string[]; bookings: CalendarBooking[]; pending: string[]; failed?: string[] }
  original?: CalendarBooking
  draft?: BookingDraft
  bottomInset?: number
  saving?: boolean
  refreshing?: boolean
  loading: boolean
  pendingDays?: string[]
  failed: boolean
  onRetry: () => void
  onDay: (day: string) => void
  onScrollDays: (days: number) => void
  onOpen: (booking: CalendarBooking) => void
  onDraft: (draft: BookingDraft) => void
  onDragPreview?: (draft: BookingDraft | undefined) => void
}

export function Schedule({
  days,
  now,
  bookings,
  adjacent,
  original,
  draft,
  bottomInset = 0,
  saving = false,
  refreshing,
  loading,
  pendingDays = loading ? days : [],
  failed,
  onRetry,
  onDay,
  onScrollDays,
  onOpen,
  onDraft,
  onDragPreview,
}: Props) {
  const grid = useRef<HTMLDivElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const viewing = !!original && !draft && bottomInset > 0
  const viewedBookingId = viewing ? original.id : undefined
  useLayoutEffect(() => {
    if (!viewedBookingId || loading || failed) return
    const area = scroll.current
    const card = area?.querySelector<HTMLElement>('[data-active="true"]')
    if (!area || !card) return

    // The details sheet reserves space below the scroller. Reveal the selected
    // meeting without resetting the user's scroll when the sheet closes.
    const viewport = area.getBoundingClientRect()
    const booking = card.getBoundingClientRect()
    const gap = 12
    if (booking.top < viewport.top + gap || booking.height > viewport.height - gap * 2) {
      area.scrollTop += booking.top - viewport.top - gap
    } else if (booking.bottom > viewport.bottom - gap) {
      area.scrollTop += booking.bottom - viewport.bottom + gap
    }
  }, [viewedBookingId, bottomInset, loading, failed])
  const canScroll = !!adjacent && !draft && !saving
  const { viewport, listen, motion, pan } = useTimelineScroll(
    days[0]!,
    days.length,
    canScroll,
    onScrollDays,
  )
  const trackStyle = {
    '--slide': `${(100 * motion.offset) / days.length}%`,
    '--slide-duration': motion.settling ? `${SCROLL_DURATION}ms` : '0ms',
  } as CSSProperties
  const moving = !!motion.offset || motion.settling
  const today = dateKey(now)
  const time = now.getHours() * 60 + now.getMinutes()
  const showNow = days.includes(today) && time >= bookingRules.OPENS_AT && time < bookingRules.CLOSES_AT
  const zone = now.toLocaleTimeString('ru-RU', { timeZoneName: 'shortOffset' }).split(' ').at(-1)
  const visible = bookings.filter((item) => !draft || item.id !== original?.id)
  const previews =
    canScroll && moving
      ? ([
          ['before', adjacent.before],
          ['after', adjacent.after],
        ] as const)
      : []

  function label(day: string) {
    return (
      <>
        {dayLabel(day, { weekday: 'short' })}{' '}
        <span data-today={day === today}>{localDay(day).getDate()}</span>
      </>
    )
  }

  return (
    <div className={styles.schedule} ref={listen}>
      {days.length === 7 && <MonthStrip firstDay={days[0]!} count={days.length} offset={motion.offset} />}
      <div className={styles.daysHeading} aria-live="polite">
        <span className={styles.zone}>{zone}</span>
        <div className={styles.viewport}>
          <div className={styles.track} style={trackStyle}>
            {days.map((day) => (
              <button
                key={day}
                aria-label={dayLabel(day, { dateStyle: 'full' })}
                className={styles.dayLabel}
                data-calendar-navigation
                onClick={() => onDay(day)}
              >
                {label(day)}
              </button>
            ))}
            {previews.map(([side, dates]) => (
              <div key={side} className={styles.preview} data-side={side} aria-hidden="true" inert>
                {dates.map((day) => (
                  <div key={day} className={styles.dayLabel}>
                    {label(day)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div
        className={styles.scroll}
        ref={scroll}
        data-viewing-booking={viewing || undefined}
        style={{ '--bottom-inset': `${bottomInset}px` } as CSSProperties}
      >
        <section
          className={styles.timeline}
          aria-label="Расписание переговорной"
          aria-busy={loading || refreshing}
        >
          <div className={styles.hours}>
            {hours.map((hour) => (
              <span key={hour} style={{ top: position(hour) }}>
                {formatTime(hour)}
              </span>
            ))}
            {showNow && !loading && (
              <strong style={{ top: position(time) }}>{formatTime(time)}</strong>
            )}
          </div>
          <div className={styles.viewport} ref={viewport}>
            <div className={styles.track} ref={grid} style={trackStyle}>
              {days.map((date) =>
                pendingDays.includes(date) ? (
                  <div key={date} className={styles.skeleton} data-loading-day={date} />
                ) : (
                  <DayTimeline
                    key={date}
                    date={date}
                    now={now}
                    selected={original?.id}
                    bookings={visible.filter((item) => item.date === date)}
                    onOpen={motion.settling ? undefined : onOpen}
                    onPan={canScroll ? pan : undefined}
                    onDraft={draft || failed || motion.settling ? undefined : onDraft}
                  />
                ),
              )}
              {loading && (
                <span className={styles.status} role="status">
                  <Spinner aria-hidden className="size-4" />
                  Загружаем бронирования…
                </span>
              )}
              {failed && (
                <div className={styles.loadError} role="alert">
                  <CircleAlert aria-hidden />
                  Не удалось загрузить расписание.
                  <Button variant="outline" onClick={onRetry}>
                    Попробовать ещё раз
                  </Button>
                </div>
              )}
              {previews.map(([side, dates]) => (
                <div key={side} className={styles.preview} data-side={side} aria-hidden="true" inert>
                  {dates.map((date) =>
                    adjacent?.pending.includes(date) ? (
                      <div key={date} className={styles.skeleton} data-loading-day={date}>
                        <span className={styles.previewStatus}>Загрузка…</span>
                      </div>
                    ) : adjacent?.failed?.includes(date) ? (
                      <div key={date} className={styles.skeleton}>
                        <span className={styles.previewStatus}>Не загружено</span>
                      </div>
                    ) : (
                      <DayTimeline
                        key={date}
                        date={date}
                        now={now}
                        bookings={adjacent?.bookings.filter((item) => item.date === date) ?? []}
                      />
                    ),
                  )}
                </div>
              ))}
              {draft && !loading && (
                <DraftCard
                  draft={draft}
                  context={{ now, bookings, original }}
                  days={days}
                  grid={grid}
                  scroll={scroll}
                  bottomInset={bottomInset}
                  disabled={saving}
                  onChange={onDraft}
                  onDragPreview={onDragPreview}
                />
              )}
              {refreshing && !loading && (
                <span className={styles.status} role="status">
                  <Spinner aria-hidden className="size-4" />
                  Обновляем…
                </span>
              )}
              {!loading && !failed && !refreshing && days.length === 1 && !draft && !visible.length && (
                <span className={styles.emptyLabel} role="status">
                  Бронирований нет
                </span>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
