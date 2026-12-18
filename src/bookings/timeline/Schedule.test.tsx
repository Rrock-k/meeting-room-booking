// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Schedule } from './Schedule'
import { useState } from 'react'
import { consecutiveDays, shiftDay } from '../dates'
import { SCROLL_DURATION } from './useTimelineScroll'

const date = '2026-12-18'
const draft = { date, start: '12:00', end: '13:00', title: 'Review' }
const original = { ...draft, id: '1' }

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it.each(['create', 'edit'])(
  'ignores taps and selections outside the active draft in %s mode',
  (mode) => {
    vi.useFakeTimers()
    const onDraft = vi.fn()
    const editing = mode === 'edit'
    const { container } = render(
      <Schedule
        days={[date, '2026-12-19']}
        now={new Date(2026, 11, 18, 9)}
        draft={draft}
        original={editing ? original : undefined}
        bookings={editing ? [original] : []}
        failed={false}
        loading={false}
        onDraft={onDraft}
        onOpen={vi.fn()}
        onScrollDays={vi.fn()}
        onRetry={vi.fn()}
        onDay={vi.fn()}
      />,
    )
    const columns = container.querySelectorAll<HTMLElement>('[data-bookable]')
    expect(columns).toHaveLength(2)
    for (const column of columns) {
      column.setPointerCapture = vi.fn()
      column.getBoundingClientRect = () => new DOMRect(0, 0, 300, 540)
      const start = {
        pointerId: 1,
        isPrimary: true,
        button: 0,
        clientX: 80,
        clientY: 60,
        pointerType: 'touch',
      }
      fireEvent.pointerDown(column, start)
      fireEvent.pointerUp(column, start)
      for (const pointerType of ['touch', 'mouse']) {
        const pointer = { ...start, pointerType }
        fireEvent.pointerDown(column, pointer)
        act(() => {
          vi.advanceTimersByTime(350)
        })
        fireEvent.pointerMove(column, { ...pointer, clientY: 120 })
        expect(column.querySelector('[data-preview]')).toBeNull()
        fireEvent.pointerUp(column, { ...pointer, clientY: 120 })
      }
    }
    expect(onDraft).not.toHaveBeenCalled()
  },
)

function renderSchedule(count: number) {
  const onScrollDays = vi.fn()
  const { container } = render(
    <Schedule
      days={consecutiveDays(date, count)}
      adjacent={{
        before: consecutiveDays('2026-12-11', count),
        after: consecutiveDays(count === 7 ? '2026-12-25' : '2026-12-19', count),
        bookings: [{ ...original, date: '2026-12-19', title: 'Tomorrow' }],
        pending: [],
      }}
      now={new Date(2026, 11, 18, 9)}
      bookings={[original]}
      failed={false}
      loading={false}
      onDraft={vi.fn()}
      onOpen={vi.fn()}
      onScrollDays={onScrollDays}
      onRetry={vi.fn()}
      onDay={vi.fn()}
    />,
  )
  const column = container.querySelector<HTMLElement>('[data-bookable]')!
  column.setPointerCapture = vi.fn()
  const track = column.parentElement!
  Object.defineProperty(track.parentElement!, 'clientWidth', { value: count === 7 ? 700 : 300 })
  return { column, track, onScrollDays }
}

it('reveals the neighboring day during the swipe, then commits after it settles', () => {
  vi.useFakeTimers()
  const { column, track, onScrollDays } = renderSchedule(1)
  const start = {
    pointerId: 1,
    isPrimary: true,
    button: 0,
    clientX: 150,
    clientY: 0,
    pointerType: 'touch',
  }
  const end = { ...start, clientX: 30 }
  fireEvent.pointerDown(column, start)
  fireEvent.pointerMove(column, end)
  expect(track.style.getPropertyValue('--slide')).toBe('-40%')
  expect(screen.getByText('Review')).toBeTruthy()
  expect(screen.getByText('Tomorrow')).toBeTruthy()
  expect(onScrollDays).not.toHaveBeenCalled()
  fireEvent.pointerUp(column, end)
  expect(track.style.getPropertyValue('--slide')).toBe('-100%')
  act(() => vi.advanceTimersByTime(SCROLL_DURATION))
  expect(onScrollDays).toHaveBeenCalledWith(1)
})

it('returns to the active day when the pointer is cancelled', () => {
  vi.useFakeTimers()
  const { column, track, onScrollDays } = renderSchedule(1)
  const start = {
    pointerId: 1,
    isPrimary: true,
    button: 0,
    clientX: 150,
    clientY: 0,
    pointerType: 'touch',
  }
  fireEvent.pointerDown(column, start)
  fireEvent.pointerMove(column, { ...start, clientX: 270 })
  fireEvent.pointerCancel(column, start)
  act(() => vi.advanceTimersByTime(SCROLL_DURATION))
  expect(track.style.getPropertyValue('--slide')).toBe('0%')
  expect(onScrollDays).not.toHaveBeenCalled()
})

it('scrolls the week horizontally and snaps to whole days', () => {
  vi.useFakeTimers()
  const { column, track, onScrollDays } = renderSchedule(7)
  expect(fireEvent.wheel(column, { deltaY: 150, cancelable: true })).toBe(true)
  expect(fireEvent.wheel(column, { deltaX: 180, cancelable: true })).toBe(false)
  expect(Number.parseFloat(track.style.getPropertyValue('--slide'))).toBeCloseTo((-100 * 180) / 700)
  act(() => vi.runAllTimers())
  expect(onScrollDays).toHaveBeenCalledWith(2)
})

it('keeps accepting wheel events across multiple weeks while loading', () => {
  vi.useFakeTimers()
  function Calendar() {
    const [start, setStart] = useState(date)
    const days = consecutiveDays(start, 7)
    const before = consecutiveDays(shiftDay(start, -7), 7)
    const after = consecutiveDays(shiftDay(start, 7), 7)
    return (
      <Schedule
        days={days}
        now={new Date(2026, 11, 18, 9)}
        adjacent={{ before, after, pending: [...before, ...after], bookings: [] }}
        bookings={[]}
        failed={false}
        loading
        onDraft={vi.fn()}
        onOpen={vi.fn()}
        onScrollDays={(step) => setStart((day) => shiftDay(day, step))}
        onRetry={vi.fn()}
        onDay={vi.fn()}
      />
    )
  }
  const { container } = render(<Calendar />)
  const firstDay = () => container.querySelector('[data-loading-day]')!
  const track = firstDay().parentElement!
  Object.defineProperty(track.parentElement!, 'clientWidth', { value: 700 })
  fireEvent.wheel(firstDay(), { deltaX: 180, cancelable: true })
  expect(screen.getAllByText('Загрузка…')).not.toHaveLength(0)
  fireEvent.wheel(firstDay(), { deltaX: 550, cancelable: true })
  expect(firstDay().getAttribute('data-loading-day')).toBe('2026-12-25')
  expect(Number.parseFloat(track.style.getPropertyValue('--slide'))).toBeCloseTo(-30 / 7)
  fireEvent.wheel(firstDay(), { deltaX: 730, cancelable: true })
  expect(firstDay().getAttribute('data-loading-day')).toBe('2027-01-01')
  fireEvent.wheel(firstDay(), { deltaX: 50, cancelable: true })
  act(() => vi.runAllTimers())
  expect(firstDay().getAttribute('data-loading-day')).toBe('2027-01-02')
})
