// @vitest-environment jsdom
import { useQuery } from '@tanstack/react-query'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw/http'
import { afterEach, describe, expect, it } from 'vitest'
import { createQueryWrapper } from '../test/render'
import { mock, origin, server, useMockServer } from '../test/server'
import { bookingsQuery, useDeleteBooking, useSaveBooking } from './queries'
import { consecutiveDays } from './dates'
import { useSchedule } from './useSchedule'

useMockServer()
afterEach(cleanup)

const date = '2099-05-19'
const nextWeek = '2099-05-25'
const draft = { date, start: '10:00', end: '11:00', title: 'Planning' }
const meeting = { ...draft, id: '1' }
const url = `${origin}/api/bookings`

function pauseNextGet() {
  let release!: () => void
  const pending = new Promise<void>((resolve) => { release = resolve })
  let request: Request | undefined
  server.use(http.get(url, async (args) => {
    request = args.request
    await pending
    return HttpResponse.json([])
  }, { once: true }))
  return {
    release,
    waitForRequest: () => waitFor(() => {
      if (!request) throw new Error('Waiting for GET /api/bookings')
      return request
    }),
  }
}

function setup() {
  const { client, wrapper } = createQueryWrapper()
  const hook = renderHook((day) => ({
    // Tests inspect the result outside render, including errors with unchanged data.
    list: useQuery({ ...bookingsQuery(day), notifyOnChangeProps: 'all' }),
    save: useSaveBooking(),
    remove: useDeleteBooking(),
  }), { wrapper, initialProps: date })

  return { ...hook, client }
}

describe('week query', () => {
  it('shares one range request between day and week views and loads only a missing week when scrolling', async () => {
    const followingDay = { ...meeting, date: '2099-05-20', id: 'next' }
    const followingWeek = { ...meeting, date: nextWeek, id: 'next-week' }
    mock.reset([followingDay, followingWeek, meeting])
    const ranges: string[] = []
    const track = ({ request }: { request: Request }) => {
      if (request.method === 'GET') ranges.push(new URL(request.url).search)
    }
    server.events.on('request:start', track)
    try {
      const { wrapper } = createQueryWrapper()
      const { result, rerender } = renderHook((days) => useSchedule(days, false), {
        wrapper,
        initialProps: [date],
      })
      await waitFor(() => expect(result.current.records).toEqual([meeting]))
      rerender(consecutiveDays('2099-05-18', 7))
      expect(result.current.records).toEqual([meeting, followingDay])
      expect(result.current.loading).toBe(false)
      expect(ranges).toEqual(['?from=2099-05-18&to=2099-05-24'])

      rerender(consecutiveDays(date, 7))
      await waitFor(() =>
        expect(result.current.records).toEqual([meeting, followingDay, followingWeek]),
      )
      rerender([date])
      expect(result.current.records).toEqual([meeting])
      expect(ranges).toEqual([
        '?from=2099-05-18&to=2099-05-24',
        '?from=2099-05-25&to=2099-05-31',
      ])
    } finally {
      server.events.removeListener('request:start', track)
    }
  })

  it('distinguishes a failed load from an empty day and supports manual retry', async () => {
    mock.scenarios.failNextRead = true
    const { result } = setup()
    expect(result.current.list.isPending).toBe(true)
    await waitFor(() => expect(result.current.list.isError).toBe(true))
    expect(result.current.list.error).toMatchObject({ status: 500 })
    expect(result.current.list.data).toBeUndefined()
    await act(async () => { await result.current.list.refetch() })
    await waitFor(() => expect(result.current.list.data).toEqual([]))
  })

  it('cancels a pending GET when switching to another week', async () => {
    const pending = pauseNextGet()
    mock.reset([meeting])
    const { result, rerender, client } = setup()
    const request = await pending.waitForRequest()
    rerender(nextWeek)
    pending.release()
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    expect(request.signal.aborted).toBe(true)
    rerender(date)
    await waitFor(() => expect(result.current.list.data).toEqual([meeting]))
    expect(client.getQueryData(bookingsQuery(nextWeek).queryKey)).toEqual([])
  })
})

describe('booking mutations', () => {
  it('refreshes only once when a booking moves within the same week', async () => {
    mock.reset([meeting])
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([meeting]))
    const reads: Request[] = []
    const track = ({ request }: { request: Request }) => {
      if (request.method === 'GET') reads.push(request)
    }
    server.events.on('request:start', track)
    try {
      const moved = { ...draft, date: '2099-05-20' }
      act(() => result.current.save.mutate({ draft: moved, original: meeting }))
      await waitFor(() => expect(result.current.save.isSuccess).toBe(true))
      expect(result.current.list.data).toEqual([{ ...moved, id: meeting.id }])
      expect(reads).toHaveLength(1)
    } finally {
      server.events.removeListener('request:start', track)
    }
  })

  it('does not reuse a pending first GET that started before the write', async () => {
    const pending = pauseNextGet()
    const { result } = setup()
    await pending.waitForRequest()
    try {
      act(() => result.current.save.mutate({ draft }))
      await waitFor(() => expect(result.current.save.isSuccess).toBe(true))
      expect(result.current.list.data).toEqual([result.current.save.data])
    } finally {
      pending.release()
    }
  })

  it('waits for the refreshed schedule before reporting success', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([]))

    const pending = pauseNextGet()
    act(() => result.current.save.mutate({ draft }))
    await waitFor(() => expect(result.current.list.isRefetching).toBe(true))
    expect(result.current.save.isPending).toBe(true)
    pending.release()
    await waitFor(() => expect(result.current.save.isSuccess).toBe(true))
    expect(result.current.list.isFetching).toBe(false)
  })

  it('refreshes both weeks of a move without invalidating unrelated weeks', async () => {
    mock.reset([meeting])
    const { client, wrapper } = createQueryWrapper()
    const other = bookingsQuery('2099-06-02')
    client.setQueryData(other.queryKey, [])
    const { result } = renderHook(() => ({
      from: useQuery(bookingsQuery(date)),
      to: useQuery(bookingsQuery(nextWeek)),
      save: useSaveBooking(),
    }), { wrapper })
    await waitFor(() => expect(result.current.from.data).toEqual([meeting]))
    await waitFor(() => expect(result.current.to.data).toEqual([]))
    act(() => result.current.save.mutate({ draft: { ...draft, date: nextWeek }, original: meeting }))
    await waitFor(() => expect(result.current.save.isSuccess).toBe(true))
    expect(result.current.from.data).toEqual([])
    expect(result.current.to.data).toEqual([{ ...meeting, date: nextWeek }])
    expect(client.getQueryState(other.queryKey)?.isInvalidated).toBe(false)
  })

  it('refreshes the schedule after deletion', async () => {
    mock.reset([meeting])
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([meeting]))
    act(() => result.current.remove.mutate(meeting))
    await waitFor(() => expect(result.current.remove.isSuccess).toBe(true))
    expect(result.current.list.data).toEqual([])
  })

  it('removes stale data when a booking has already been deleted elsewhere', async () => {
    mock.reset([meeting])
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([meeting]))
    mock.reset()
    act(() => result.current.remove.mutate(meeting))
    await waitFor(() => expect(result.current.remove.error).toMatchObject({ status: 404 }))
    expect(result.current.list.data).toEqual([])
  })

  it('refreshes the original week if a booking disappears before editing', async () => {
    mock.reset([meeting])
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([meeting]))
    mock.reset()
    act(() => result.current.save.mutate({ draft: { ...draft, date: nextWeek }, original: meeting }))
    await waitFor(() => expect(result.current.save.error).toMatchObject({ status: 404 }))
    expect(result.current.list.data).toEqual([])
  })

  it('keeps a successful write separate from a failed refresh', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    mock.scenarios.failNextRead = true
    act(() => result.current.save.mutate({ draft }))
    await waitFor(() => expect(result.current.save.isSuccess).toBe(true))
    expect(result.current.list.isRefetchError).toBe(true)
    await act(async () => { await result.current.list.refetch() })
    await waitFor(() => expect(result.current.list.data).toEqual([result.current.save.data]))
  })

  it('does not retry a failed write or discard the submitted values', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    mock.scenarios.failNextWrite = true
    act(() => result.current.save.mutate({ draft }))
    await waitFor(() => expect(result.current.save.error).toMatchObject({ status: 500 }))
    expect(result.current.save.variables).toEqual({ draft })
    expect(result.current.list.data).toEqual([])
  })
})

describe('server conflicts', () => {
  it('exposes the conflict and submitted draft while the new schedule is still loading', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    const pending = pauseNextGet()
    mock.scenarios.conflictOnce = true
    act(() => result.current.save.mutate({ draft }))
    try {
      const request = await pending.waitForRequest()
      await waitFor(() => expect(result.current.save.error).toMatchObject({ status: 409 }))
      expect(result.current.save.variables).toEqual({ draft })
      expect(result.current.list.isRefetching).toBe(true)

      // A corrected write must supersede the old refresh, even if it is still pending.
      const corrected = { ...draft, start: '11:00', end: '12:00' }
      act(() => result.current.save.mutate({ draft: corrected }))
      await waitFor(() => expect(result.current.save.isSuccess).toBe(true))
      expect(request.signal.aborted).toBe(true)
    } finally {
      pending.release()
    }
    await waitFor(() => expect(result.current.list.data).toHaveLength(2))
  })

  it('refreshes the submitted week if the user switches weeks before the 409 arrives', async () => {
    let respond!: () => void
    const pending = new Promise<void>((resolve) => { respond = resolve })
    server.use(http.post(url, async () => {
      await pending
      mock.reset([meeting])
      return HttpResponse.json({ code: 'conflict' }, { status: 409 })
    }))
    const { result, rerender, client } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    act(() => result.current.save.mutate({ draft }))
    await waitFor(() => expect(result.current.save.isPending).toBe(true))
    rerender(nextWeek)
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    respond()
    await waitFor(() => expect(result.current.save.error).toMatchObject({ status: 409 }))
    await waitFor(() => expect(client.getQueryData(bookingsQuery(date).queryKey)).toEqual([meeting]))
    expect(result.current.list.data).toEqual([])
  })

  it('refreshes the list on 409 and allows a corrected submission', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    mock.scenarios.conflictOnce = true
    act(() => result.current.save.mutate({ draft }))
    await waitFor(() => expect(result.current.save.error).toMatchObject({ status: 409 }))
    expect(result.current.save.variables).toEqual({ draft })
    await waitFor(() => expect(result.current.list.data).toMatchObject([
      { date, start: '10:00', end: '11:00' },
    ]))

    const corrected = { ...draft, start: '11:00', end: '12:00' }
    act(() => result.current.save.mutate({ draft: corrected }))
    await waitFor(() => expect(result.current.save.isSuccess).toBe(true))
    expect(result.current.list.data).toHaveLength(2)
    expect(result.current.list.data?.[1]).toMatchObject(corrected)
  })

  it('fetches the target of a rejected move even if it has never been opened', async () => {
    mock.reset([meeting])
    const { result, client } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([meeting]))
    mock.scenarios.conflictOnce = true
    const move = { draft: { ...draft, date: nextWeek }, original: meeting }
    act(() => result.current.save.mutate(move))
    await waitFor(() => expect(result.current.save.error).toMatchObject({ status: 409 }))
    expect(result.current.save.variables).toEqual(move)
    expect(result.current.list.data).toEqual([meeting])
    await waitFor(() => expect(client.getQueryData(bookingsQuery(nextWeek).queryKey)).toMatchObject([
      { date: nextWeek, start: draft.start, end: draft.end },
    ]))
  })

  it('keeps 409 and previous data on refresh failure, then retries only the GET', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.list.data).toEqual([]))
    mock.scenarios.conflictOnce = true
    mock.scenarios.failNextRead = true
    act(() => result.current.save.mutate({ draft }))
    await waitFor(() => expect(result.current.save.error).toMatchObject({ status: 409 }))
    await waitFor(() => expect(result.current.list.error).toMatchObject({ status: 500 }))
    expect(result.current.list.data).toEqual([])

    mock.scenarios.failNextWrite = true
    await act(async () => { await result.current.list.refetch() })
    await waitFor(() => expect(result.current.list.data).toHaveLength(1))
    expect(result.current.list.error).toBeNull()
    expect(result.current.save.error).toMatchObject({ status: 409 })
    expect(result.current.save.variables).toEqual({ draft })
    expect(mock.scenarios.failNextWrite).toBe(true)
  })
})
