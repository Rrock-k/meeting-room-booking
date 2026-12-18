import { useState } from 'react'
import { consecutiveDays, shiftDay, visibleDays } from './dates'

export type CalendarPosition = { day: string; view: number; weekStart?: string }

export function useCalendarNavigation(initialDay: string, mobile: boolean, activeDay?: string) {
  const [position, goTo] = useState<CalendarPosition>({ day: initialDay, view: 1 })
  const { day, view, weekStart } = position
  const count = mobile ? 1 : view
  const selectedDate = activeDay ?? day
  const scrolledWeek = weekStart && consecutiveDays(weekStart, 7)
  const days = count === 7 && scrolledWeek && scrolledWeek.includes(selectedDate)
    ? scrolledWeek
    : visibleDays(count === 3 ? day : selectedDate, count)

  function focusDay(next: string) {
    // Keep a three-day window in place when its selected event moves within it.
    if (count !== 3 || !days.includes(next)) {
      goTo((current) => current.day === next ? current : { ...current, day: next })
    }
  }

  function pageDestination(direction: number): CalendarPosition {
    const offset = direction * count
    const start = count === 7 && weekStart ? shiftDay(days[0]!, offset) : undefined
    return { day: shiftDay(day, offset), view, weekStart: start }
  }

  function scrollDestination(offset: number): CalendarPosition {
    const start = shiftDay(days[0]!, offset)
    return { day: start, view, weekStart: count === 7 ? start : undefined }
  }

  return { view, count, selectedDate, days, goTo, focusDay, pageDestination, scrollDestination }
}
