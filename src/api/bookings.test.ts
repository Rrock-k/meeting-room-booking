// @vitest-environment jsdom
import { http, HttpResponse } from 'msw/http'
import { describe, expect, it } from 'vitest'
import { mock, origin, server, useMockServer } from '../test/server'
import { createBooking, deleteBooking, listBookings, updateBooking } from './bookings'
import { ApiError } from './errors'

useMockServer()

const url = `${origin}/api/bookings`
const date = '2099-05-19'
const draft = { date, start: '10:00', end: '11:00', title: 'Planning' }

describe('bookings HTTP client', () => {
  it('creates, lists, patches a single field and handles an empty DELETE response', async () => {
    const booking = await createBooking(draft)
    expect(booking).toEqual({ ...draft, id: expect.any(String) })
    expect(await listBookings(date)).toEqual([booking])
    expect(await listBookings('2099-05-20')).toEqual([])

    const updated = await updateBooking(booking.id, { end: '11:30' })
    expect(updated).toEqual({ ...booking, end: '11:30' })
    await expect(deleteBooking(booking.id)).resolves.toBeUndefined()
    expect(await listBookings(date)).toEqual([])
  })

  it('sends JSON and escapes the ID as a single path segment', async () => {
    const id = 'room / #1'
    let received: unknown
    server.use(http.patch(`${url}/:id`, async ({ request }) => {
      received = {
        path: new URL(request.url).pathname,
        contentType: request.headers.get('content-type'),
        body: await request.json(),
      }
      return HttpResponse.json({ ...draft, id })
    }))
    await updateBooking(id, { title: draft.title })
    expect(received).toEqual({
      path: '/api/bookings/room%20%2F%20%231',
      contentType: 'application/json',
      body: { title: draft.title },
    })
  })

  it('sends only editable fields if a draft was copied from a booking', async () => {
    const copy = { ...draft, id: 'original' }
    const created = await createBooking(copy)
    expect(created.id).not.toBe(copy.id)
    const changed = { ...created, title: 'Renamed' }
    expect(await updateBooking(created.id, changed)).toEqual(changed)
  })

  it('preserves status and error code for every endpoint', async () => {
    mock.reset([{ ...draft, id: '1' }])
    await expect(listBookings('bad-date')).rejects.toMatchObject({ status: 400, code: 'invalid-date' })
    await expect(createBooking(draft)).rejects.toMatchObject({ status: 409, code: 'conflict' })
    await expect(updateBooking('1', { end: '10:05' })).rejects.toMatchObject({
      status: 422, code: 'too-short',
    })
    await expect(deleteBooking('missing')).rejects.toMatchObject({ status: 404, code: 'not-found' })
  })

  it('keeps the HTTP status even when the server returns an HTML error page', async () => {
    server.use(http.get(url, () => HttpResponse.html('<h1>Service unavailable</h1>', { status: 503 })))
    const request = listBookings(date)
    await expect(request).rejects.toBeInstanceOf(ApiError)
    await expect(request).rejects.toMatchObject({ status: 503, code: undefined })
  })

  it('distinguishes network failures from HTTP errors', async () => {
    server.use(http.get(url, () => HttpResponse.error()))
    await expect(listBookings(date)).rejects.toBeInstanceOf(TypeError)
  })

  it('forwards cancellation to fetch', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(listBookings({ from: date, to: '2099-05-25' }, controller.signal)).rejects.toMatchObject({
      name: 'AbortError',
    })
  })
})
