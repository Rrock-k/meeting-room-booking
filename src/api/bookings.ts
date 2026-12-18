import type { Booking, BookingDraft } from '../domain/booking'
import { ApiError } from './errors'

const BOOKINGS_URL = '/api/bookings'
export const CONFLICT_DRAFT_HEADER = 'X-Conflict-Draft'

function bookingBody({ date, start, end, title, color }: Partial<BookingDraft>) {
  return {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date, start, end, title, color }),
  }
}

async function request(url: string, options: RequestInit): Promise<Response> {
  const response = await fetch(url, options)
  if (response.ok) return response

  const body = await response.json().catch(() => null)
  throw new ApiError(response.status, typeof body?.code === 'string' ? body.code : undefined)
}

export type BookingDateRange = { from: string; to: string }

export async function listBookings(
  period: string | BookingDateRange,
  signal?: AbortSignal,
): Promise<Booking[]> {
  const query = new URLSearchParams(typeof period === 'string' ? { date: period } : period)
  const response = await request(`${BOOKINGS_URL}?${query}`, { signal })
  return response.json()
}

export async function createBooking(draft: BookingDraft, conflictDraftId?: string): Promise<Booking> {
  const { headers, body } = bookingBody(draft)
  const response = await request(BOOKINGS_URL, {
    method: 'POST',
    headers: conflictDraftId ? { ...headers, [CONFLICT_DRAFT_HEADER]: conflictDraftId } : headers,
    body,
  })
  return response.json()
}

export async function updateBooking(id: string, changes: Partial<BookingDraft>): Promise<Booking> {
  const response = await request(`${BOOKINGS_URL}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    ...bookingBody(changes),
  })
  return response.json()
}

export async function deleteBooking(id: string): Promise<void> {
  await request(`${BOOKINGS_URL}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
