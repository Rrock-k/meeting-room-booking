import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Booking } from '../domain/booking'
import { mock, origin, useMockServer } from '../test/server'

useMockServer()

const url = `${origin}/api/bookings`
const date = '2026-12-18'
const tomorrow = '2026-12-19'
const draft = { date, start: '10:00', end: '11:00', title: 'Review' }
const meeting = { ...draft, id: 'a' }
const next = { ...draft, start: '11:00', end: '12:00' }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 18, 9))
})

afterEach(() => {
  vi.useRealTimers()
})

async function list(day = date): Promise<Booking[]> {
  const response = await fetch(`${url}?date=${day}`)
  expect(response.status).toBe(200)
  return response.json()
}

function save(body: unknown, id?: string) {
  return fetch(id ? `${url}/${id}` : url, {
    method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function remove(id: string) {
  return fetch(`${url}/${id}`, { method: 'DELETE' })
}

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status)
  expect(await response.json()).toEqual({ code })
}

describe('GET /api/bookings', () => {
  it('filters by day and sorts by start, including past bookings', async () => {
    mock.reset([{ ...next, id: 'b' }, meeting])
    vi.setSystemTime(new Date(2026, 11, 18, 13))
    expect(await list()).toEqual([meeting, { ...next, id: 'b' }])
    expect(await list(tomorrow)).toEqual([])
  })

  it.each(['', '?date=2026-02-29', '?date=2026-2-12'])('rejects invalid date query %s', async (query) => {
    await expectError(await fetch(url + query), 400, 'invalid-date')
  })

  it('includes both endpoints of a range and sorts by date, then start time', async () => {
    const last = { ...meeting, id: 'last', date: tomorrow, start: '09:00' }
    const later = { ...next, id: 'b' }
    mock.reset([last, later, { ...meeting, id: 'outside', date: '2026-12-20' }, meeting])
    const response = await fetch(`${url}?from=${date}&to=${tomorrow}`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual([meeting, later, last])
    expect(await (await fetch(`${url}?from=${date}&to=${date}`)).json()).toEqual([meeting, later])
  })

  it.each([
    '?from=2026-12-18',
    '?to=2026-12-19',
    '?from=2026-02-29&to=2026-03-01',
    '?from=2026-12-19&to=2026-12-18',
    '?date=2026-12-18&from=2026-12-18&to=2026-12-19',
  ])('rejects an invalid or ambiguous range %s', async (query) => {
    await expectError(await fetch(url + query), 400, 'invalid-date-range')
  })
})

describe('booking lifecycle', () => {
  it('creates adjacent bookings, edits, reschedules and deletes by ID', async () => {
    const response = await save(draft)
    expect(response.status).toBe(201)
    const created: Booking = await response.json()
    expect(created).toEqual({ ...draft, id: expect.any(String) })
    expect((await save(next)).status).toBe(201)

    const edited = await save({ title: 'Обсуждение дизайна', start: '09:30' }, created.id)
    expect(edited.status).toBe(200)
    const updated = { ...created, title: 'Обсуждение дизайна', start: '09:30' }
    expect(await edited.json()).toEqual(updated)

    expect((await save({ date: tomorrow }, created.id)).status).toBe(200)
    expect(await list()).toEqual([{ ...next, id: expect.any(String) }])
    expect(await list(tomorrow)).toEqual([{ ...updated, date: tomorrow }])

    const deleted = await remove(created.id)
    expect(deleted.status).toBe(204)
    expect(await deleted.text()).toBe('')
    expect(await list(tomorrow)).toEqual([])
  })

  it('accepts bookings without a title', async () => {
    const body = { date, start: '09:15', end: '10:05' }
    expect((await save(body)).status).toBe(201)
    expect(await list()).toEqual([{ ...body, id: expect.any(String) }])
  })

  it('returns 404 for unknown IDs', async () => {
    await expectError(await save(draft, 'missing'), 404, 'not-found')
    await expectError(await remove('missing'), 404, 'not-found')
  })
})

describe('request validation', () => {
  it('rejects malformed JSON', async () => {
    const response = await fetch(url, { method: 'POST', body: '{' })
    await expectError(response, 400, 'invalid-body')
  })

  it.each([
    null, [], 'test', { date }, { ...draft, start: 600 }, { ...draft, title: null }, meeting,
  ])('rejects malformed POST body %j', async (body) => {
    await expectError(await save(body), 400, 'invalid-body')
    expect(await list()).toEqual([])
  })

  it.each([{}, { end: false }, { id: 'another' }, { extra: 'unknown' }])(
    'rejects malformed PATCH body %j without modifying the booking',
    async (body) => {
      mock.reset([meeting])
      await expectError(await save(body, meeting.id), 400, 'invalid-body')
      expect(await list()).toEqual([meeting])
    },
  )

  it.each([
    [{ date: '2026-02-30' }, 'invalid-date'],
    [{ start: '9:30' }, 'invalid-start'],
    [{ end: '24:00' }, 'invalid-end'],
    [{ start: '08:55' }, 'outside-working-hours'],
    [{ end: '10:00' }, 'invalid-order'],
    [{ end: '10:25' }, 'too-short'],
    [{ end: '12:05' }, 'too-long'],
    [{ end: '10:41' }, 'invalid-step'],
    [{ date: '2026-12-17' }, 'in-past'],
  ] as const)('validates POST and merged PATCH: %j', async (changes, error) => {
    await expectError(await save({ ...draft, ...changes }), 422, error)
    mock.reset([meeting])
    await expectError(await save(changes, meeting.id), 422, error)
    expect(await list()).toEqual([meeting])
  })

  it('rechecks the current time on every write', async () => {
    mock.reset([meeting])
    vi.setSystemTime(new Date(2026, 11, 18, 10, 1))
    await expectError(await save({ ...draft, end: '10:45' }), 422, 'in-past')
    await expectError(await save({ date: tomorrow }, meeting.id), 422, 'already-started')
    await expectError(await remove(meeting.id), 422, 'already-started')
    expect(await list()).toEqual([meeting])
  })
})

describe('conflicts', () => {
  it('allows just one concurrent request for the same time', async () => {
    const responses = await Promise.all([save(draft), save(draft)])
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409])
    expect(await list()).toHaveLength(1)
  })

  it('rejects a PATCH overlapping a different booking on the target day', async () => {
    const other = { ...meeting, id: 'b', date: tomorrow }
    mock.reset([meeting, other])
    await expectError(await save({ date: tomorrow }, meeting.id), 409, 'conflict')
    expect(await list()).toEqual([meeting])
    expect(await list(tomorrow)).toEqual([other])
  })

  it('simulates one competing POST, visible on refetch, and permits a new time', async () => {
    mock.scenarios.conflictOnce = true
    expect(await list()).toEqual([])
    await expectError(await save({ ...draft, end: '10:05' }), 422, 'too-short')
    await expectError(await save(draft), 409, 'conflict')
    const afterConflict = await list()
    expect(afterConflict).toEqual([{ ...draft, id: expect.any(String), title: expect.any(String), color: expect.any(String) }])
    expect(afterConflict[0]?.title).not.toBe(draft.title)
    await expectError(await save(draft), 409, 'conflict')
    expect(await list()).toEqual(afterConflict)
    expect((await save(next)).status).toBe(201)
  })

  it('keeps the original on a simulated PATCH conflict and never double-books it', async () => {
    mock.reset([meeting])
    mock.scenarios.conflictOnce = true
    const renamed = { ...meeting, title: 'New title' }
    expect((await save({ title: renamed.title }, meeting.id)).status).toBe(200)
    await expectError(await save(next, meeting.id), 409, 'conflict')
    expect(await list()).toEqual([renamed, { ...next, id: expect.any(String), title: expect.any(String), color: expect.any(String) }])
    expect((await save({ date: tomorrow }, meeting.id)).status).toBe(200)
  })
})

describe('demo controls', () => {
  it('can fail the refresh after a conflict, then recover', async () => {
    mock.scenarios.conflictOnce = true
    mock.scenarios.failNextRead = true
    await expectError(await save(draft), 409, 'conflict')
    await expectError(await fetch(`${url}?date=${date}`), 500, 'server-error')
    expect(await list()).toHaveLength(1)
  })

  it('fails a write once without changing the store', async () => {
    mock.reset([meeting])
    mock.scenarios.failNextWrite = true
    await expectError(await remove(meeting.id), 500, 'server-error')
    expect(await list()).toEqual([meeting])
    expect((await remove(meeting.id)).status).toBe(204)
  })

  it('resets both the data and pending scenarios', async () => {
    mock.reset([meeting])
    mock.scenarios.conflictOnce = true
    mock.scenarios.failNextRead = true
    mock.reset()
    expect(await list()).toEqual([])
    expect((await save(draft)).status).toBe(201)
  })
})
