// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DayTimeline } from './DayTimeline'

const date = '2026-12-18'
const pointer = { pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, clientX: 150 }

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

function setup() {
  const onDraft = vi.fn()
  const onPan = vi.fn()
  const { container } = render(
    <DayTimeline
      date={date}
      now={new Date(2026, 11, 18, 9, 15)}
      bookings={[{ date, id: '1', start: '11:00', end: '12:00' }]}
      onDraft={onDraft}
      onOpen={vi.fn()}
      onPan={onPan}
    />,
  )
  const column = container.firstElementChild as HTMLElement
  // One pixel per minute from 09:00 to 18:00.
  column.getBoundingClientRect = () => new DOMRect(0, 0, 300, 540)
  column.setPointerCapture = vi.fn()
  return { column, onDraft, onPan }
}

it('selects the final available half hour when tapping near the next booking', () => {
  const { column, onDraft } = setup()
  fireEvent.pointerDown(column, { ...pointer, clientY: 105 })
  fireEvent.pointerUp(column, { ...pointer, clientY: 105 })
  expect(onDraft).toHaveBeenCalledWith({ date, start: '10:30', end: '11:00' })
})

it('ignores past times and vertical scrolling before the hold threshold', () => {
  const { column, onDraft, onPan } = setup()
  fireEvent.pointerDown(column, { ...pointer, clientY: 5 })
  fireEvent.pointerUp(column, { ...pointer, clientY: 5 })
  fireEvent.pointerDown(column, { ...pointer, clientY: 45 })
  fireEvent.pointerMove(column, { ...pointer, clientY: 100 })
  fireEvent.pointerUp(column, { ...pointer, clientY: 100 })
  expect(onDraft).not.toHaveBeenCalled()
  expect(onPan).not.toHaveBeenCalled()
})

it.each([20, 270])('tracks a swipe to x=%i without creating a draft', (x) => {
  const { column, onDraft, onPan } = setup()
  fireEvent.pointerDown(column, { ...pointer, clientY: 45 })
  fireEvent.pointerMove(column, { ...pointer, clientY: 47, clientX: x })
  fireEvent.pointerUp(column, { ...pointer, clientY: 47, clientX: x })
  expect(onPan.mock.calls).toEqual([
    [x - 150, 'move'],
    [x - 150, 'end'],
  ])
  expect(onDraft).not.toHaveBeenCalled()
})

it.each([
  [45, 160, '09:45', '11:00'],
  [180, 400, '12:00', '14:00'],
  [465, 545, '16:45', '18:00'],
] as const)('clamps a long press from %i to %i to the available interval', (from, to, start, end) => {
  vi.useFakeTimers()
  const { column, onDraft } = setup()
  fireEvent.pointerDown(column, { ...pointer, clientY: from })
  act(() => {
    vi.advanceTimersByTime(350)
  })
  fireEvent.pointerMove(column, { ...pointer, clientY: to })
  expect(column.querySelector('[data-preview]')?.textContent).toContain(`${start} – ${end}`)
  fireEvent.pointerUp(column, { ...pointer, clientY: to })
  expect(onDraft).toHaveBeenCalledWith({ date, start, end })
})

it.each([
  ['2026-12-17', 100],
  ['2026-12-18', (15 / 540) * 100],
  ['2026-12-19', 0],
])('marks only elapsed time in the column for %s', (day, elapsed) => {
  const { container } = render(
    <DayTimeline date={day} now={new Date(2026, 11, 18, 9, 15)} bookings={[]} />,
  )
  const hatch = container.querySelector<HTMLElement>('[data-past-time]')
  if (elapsed === 0) expect(hatch).toBeNull()
  else expect(Number.parseFloat(hatch!.style.height)).toBeCloseTo(elapsed)
})
