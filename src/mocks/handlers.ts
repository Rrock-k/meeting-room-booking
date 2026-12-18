import { http, HttpResponse } from 'msw/http'
import { CONFLICT_DRAFT_HEADER } from '../api/bookings'
import {
  type Booking,
  type BookingDraft,
  type BookingError,
  canModifyBooking,
  validateBooking,
} from '../domain/booking'
import { isBookingColor, pickBookingColor } from '../domain/bookingColor'
import { isValidDate } from '../domain/time'
import { createScenarios, shouldFail } from './scenarios'
import { BookingStore } from './store'

type ErrorCode = BookingError | 'invalid-body' | 'invalid-date-range' | 'not-found' | 'server-error'

function error(status: number, code: ErrorCode) {
  return HttpResponse.json({ code }, { status })
}

function isBookingPatch(body: unknown): body is Partial<BookingDraft> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false

  const fields = Object.entries(body)
  return fields.length > 0 && fields.every(([key, value]) =>
    key === 'color'
      ? isBookingColor(value)
      : ['date', 'start', 'end', 'title'].includes(key) && typeof value === 'string',
  )
}

export function createBookingMock(origin: string) {
  const url = `${origin}/api/bookings`
  const store = new BookingStore()
  const scenarios = createScenarios()
  const simulatedDrafts = new Set<string>()

  function reset(bookings: readonly Booking[] = []) {
    store.reset(bookings)
    simulatedDrafts.clear()
    Object.assign(scenarios, createScenarios())
  }

  async function save(request: Request, id?: string) {
    if (await shouldFail(scenarios, 'failNextWrite')) return error(500, 'server-error')
    const body: unknown = await request.json().catch(() => null)
    if (!isBookingPatch(body)) return error(400, 'invalid-body')

    // Keep the read, validation and write synchronous so two requests cannot claim one slot.
    const original = id === undefined ? undefined : store.get(id)
    if (id !== undefined && !original) return error(404, 'not-found')

    const { date, start, end, title, color } = { ...original, ...body }
    if (date === undefined || start === undefined || end === undefined) {
      return error(400, 'invalid-body')
    }

    const draft = { date, start, end, title, color }
    const context = { now: scenarios.now ?? new Date(), bookings: store.list(date) }
    const issue = validateBooking(draft, { ...context, original })
    if (issue) return error(issue === 'conflict' ? 409 : 422, issue)

    const simulationId = scenarios.simulateCreateConflicts && id === undefined
      ? request.headers.get(CONFLICT_DRAFT_HEADER)
      : null
    const simulateForDraft = simulationId && !simulatedDrafts.has(simulationId)
    // A competing booking must fit even while the original still exists.
    if ((simulateForDraft || scenarios.conflictOnce) && validateBooking(draft, context) === null) {
      scenarios.conflictOnce = false
      if (simulationId) simulatedDrafts.add(simulationId)
      const fallback = pickBookingColor(date, [...context.bookings, draft], Math.random())
      store.save({ ...draft, title: 'Другая встреча', color: fallback })
      return error(409, 'conflict')
    }

    return HttpResponse.json(store.save(draft, id), { status: original ? 200 : 201 })
  }

  const handlers = [
    http.get(url, async ({ request }) => {
      if (await shouldFail(scenarios, 'failNextRead')) return error(500, 'server-error')
      const params = new URL(request.url).searchParams
      const date = params.get('date')
      if (params.has('from') || params.has('to')) {
        const from = params.get('from')
        const to = params.get('to')
        if (date !== null || !from || !to || !isValidDate(from) || !isValidDate(to) || from > to) {
          return error(400, 'invalid-date-range')
        }
        return HttpResponse.json(store.list(from, to))
      }
      if (!date || !isValidDate(date)) return error(400, 'invalid-date')
      return HttpResponse.json(store.list(date))
    }),

    http.post(url, ({ request }) => save(request)),

    http.patch<{ id: string }>(`${url}/:id`, ({ request, params }) => save(request, params.id)),

    http.delete<{ id: string }>(`${url}/:id`, async ({ params }) => {
      if (await shouldFail(scenarios, 'failNextWrite')) return error(500, 'server-error')
      const booking = store.get(params.id)
      if (!booking) return error(404, 'not-found')
      if (!canModifyBooking(booking, scenarios.now ?? new Date())) return error(422, 'already-started')

      store.delete(params.id)
      return new HttpResponse(null, { status: 204 })
    }),
  ]

  return { handlers, scenarios, reset }
}
