import { queryOptions, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { createBooking, deleteBooking, listBookings, updateBooking } from '../api/bookings'
import { ApiError } from '../api/errors'
import type { Booking, BookingDraft } from '../domain/booking'
import { startOfWeek, weekRange } from './dates'

export const bookingsKey = ['bookings'] as const

export function bookingsQuery(day: string) {
  const range = weekRange(day)
  return queryOptions({
    queryKey: [...bookingsKey, range] as const,
    queryFn: ({ signal }) => listBookings(range, signal),
    staleTime: 30_000,
    retry: false,
  })
}

async function invalidateWeek(client: QueryClient, date: string) {
  const week = { queryKey: bookingsQuery(date).queryKey, exact: true }
  // Invalidation alone can reuse an unfinished first GET from before the write.
  await client.cancelQueries(week)
  await client.invalidateQueries(week)
}

type SaveBooking = {
  draft: BookingDraft
  original?: Booking
  conflictDraftId?: string
}

export function useSaveBooking() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: ({ draft, original, conflictDraftId }: SaveBooking) =>
      original ? updateBooking(original.id, draft) : createBooking(draft, conflictDraftId),

    async onSuccess(saved, { original }) {
      const updates = [invalidateWeek(client, saved.date)]
      if (original && startOfWeek(original.date) !== startOfWeek(saved.date)) {
        updates.push(invalidateWeek(client, original.date))
      }
      await Promise.all(updates)
    },

    async onError(error, { draft, original }) {
      if (!(error instanceof ApiError)) return

      if (error.status === 409) {
        // The rejected slot can be in a week that hasn't been opened yet.
        const query = bookingsQuery(draft.date)
        await client.cancelQueries({ queryKey: query.queryKey, exact: true })
        // Expose the 409 immediately. The week query tracks the refresh and any read error.
        void client.query({ ...query, staleTime: 0 }).catch(() => undefined)
      }

      if (error.status === 404 && original) {
        await invalidateWeek(client, original.date)
      }
    },
  })
}

export function useDeleteBooking() {
  const client = useQueryClient()

  return useMutation({
    mutationFn: (booking: Booking) => deleteBooking(booking.id),
    onSettled(_, error, booking) {
      if (!error || (error instanceof ApiError && error.status === 404)) {
        return invalidateWeek(client, booking.date)
      }
    },
  })
}
