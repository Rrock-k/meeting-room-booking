import { useLayoutEffect, useRef } from 'react'
import { consecutiveDays, dayLabel, shiftDay } from '../dates'
import styles from './MonthStrip.module.css'

type MonthGroup = { month: string; firstDay: string; length: number }

function groupMonths(days: readonly string[]) {
  const groups: MonthGroup[] = []
  for (const day of days) {
    const month = day.slice(0, 7)
    const previous = groups.at(-1)
    if (previous?.month === month) previous.length += 1
    else groups.push({ month, firstDay: day, length: 1 })
  }
  return groups
}

export function MonthStrip({ firstDay, count, offset }: { firstDay: string; count: number; offset: number }) {
  const viewport = useRef<HTMLDivElement>(null)
  const sync = useRef<() => void>(undefined)
  const days = consecutiveDays(shiftDay(firstDay, -count), count * 3)
  const active = days[Math.floor(count - offset)]?.slice(0, 7)

  useLayoutEffect(() => {
    const element = viewport.current
    if (!element) return
    sync.current = () => { element.scrollLeft = element.clientWidth * (1 - offset / count) }
    sync.current()
  }, [offset, count])

  useLayoutEffect(() => {
    if (!viewport.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => sync.current?.())
    observer.observe(viewport.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={viewport} className={styles.viewport} aria-hidden="true" data-month-strip="">
      <div className={styles.track}>
        {groupMonths(days).map(({ month, firstDay: day, length }) => (
          <div key={month} className={styles.group} style={{ width: `${100 * length / days.length}%` }}>
            <span className={styles.title} data-month={month} data-current={month === active}>
              {dayLabel(day, { month: 'long' })}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
