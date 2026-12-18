import { useQueries } from '@tanstack/react-query'
import { shiftDay, startOfWeek } from './dates'
import { bookingsQuery } from './queries'

function weekStarts(days: string[]) {
  return [...new Set(days.map(startOfWeek))]
}

export function useSchedule(days: string[], preloadNeighbors: boolean) {
  const count = days.length
  const before = days.map((day) => shiftDay(day, -count))
  const after = days.map((day) => shiftDay(day, count))
  const neighbors = [...before, ...after]
  // Keep a second screen warm in both directions in multi-day views.
  const buffer = count === 1
    ? neighbors
    : [...neighbors, ...before.map((day) => shiftDay(day, -count)), ...after.map((day) => shiftDay(day, count))]
  const weeks = weekStarts(preloadNeighbors ? [...days, ...buffer] : days)
  const queries = useQueries({ queries: weeks.map(bookingsQuery) })
  const byWeek = new Map(weeks.map((week, index) => [week, queries[index]!]))
  const allRecords = queries.flatMap((query) => query.data ?? [])

  const queryFor = (date: string) => byWeek.get(startOfWeek(date))
  const pending = (date: string) => {
    const query = queryFor(date)
    return !query || (!query.data && !query.isError)
  }
  const errored = (date: string) => {
    const query = queryFor(date)
    return !!query?.isError && !query.isFetching
  }
  const visibleQueries = weekStarts(days).map((week) => byWeek.get(week)!)

  return {
    records: allRecords.filter(({ date }) => days.includes(date)),
    pendingDays: days.filter(pending),
    loading: days.some(pending),
    failed: days.some(errored),
    adjacent: {
      before,
      after,
      bookings: allRecords.filter(({ date }) => neighbors.includes(date)),
      pending: neighbors.filter(pending),
      failed: neighbors.filter(errored),
    },
    refreshing: visibleQueries.some((query) => query.isRefetching && !!query.data),
    retry: () => {
      for (const query of visibleQueries) if (query.isError) void query.refetch()
    },
  }
}
