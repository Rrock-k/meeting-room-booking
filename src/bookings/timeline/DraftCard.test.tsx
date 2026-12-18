// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DraftCard } from './DraftCard'

const date = '2026-12-18'
const tomorrow = '2026-12-19'
const draft = { date, start: '12:00', end: '13:00', title: 'Review' }
const original = { ...draft, id: '1' }
const other = { id: '2', date, start: '14:00', end: '15:00' }
const now = new Date(2026, 11, 18, 11, 20)
const pointer = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  pointerType: 'touch',
  clientX: 100,
  clientY: 200,
}
afterEach(cleanup)

function setup({ editing = false, saving = false, part = /Переместить бронь/ } = {}) {
  const onChange = vi.fn()
  // Two columns, one pixel per minute.
  const surface = document.createElement('div')
  surface.getBoundingClientRect = () => new DOMRect(0, 0, 400, 540)
  const context = editing ? { now, bookings: [original, other], original } : { now, bookings: [other] }
  render(
    <DraftCard
      draft={draft}
      context={context}
      days={[date, tomorrow]}
      grid={{ current: surface }}
      scroll={{ current: surface }}
      disabled={saving}
      onChange={onChange}
    />,
  )
  const handle = screen.getByRole('button', { name: part })
  handle.setPointerCapture = vi.fn()
  return { onChange, handle }
}

it('commits only on drop, preserving duration and title across days', () => {
  const { handle, onChange } = setup()
  const target = { ...pointer, clientX: 300, clientY: 319 }
  fireEvent.pointerDown(handle, pointer)
  fireEvent.pointerMove(handle, target)
  expect(screen.getByRole('status').textContent).toContain('14:00 – 15:00')
  expect(onChange).not.toHaveBeenCalled()
  fireEvent.pointerUp(handle, target)
  expect(onChange).toHaveBeenCalledExactlyOnceWith({
    ...draft,
    date: tomorrow,
    start: '14:00',
    end: '15:00',
  })
})

it('keeps an overlapping move as an unsaved draft', () => {
  const { handle, onChange } = setup({ editing: true })
  const target = { ...pointer, clientY: 290 }
  fireEvent.pointerDown(handle, pointer)
  fireEvent.pointerMove(handle, target)
  expect(screen.getByRole('status').textContent).toBe('Уже занято')
  fireEvent.pointerUp(handle, target)
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...draft, start: '13:30', end: '14:30' })
})

it('leaves the original draft when dropped in the past', () => {
  const { handle, onChange } = setup({ editing: true })
  const target = { ...pointer, clientY: 145 }
  fireEvent.pointerDown(handle, pointer)
  fireEvent.pointerMove(handle, target)
  expect(screen.getByRole('status').textContent).toBe('Недоступно')
  fireEvent.pointerUp(handle, target)
  expect(onChange).not.toHaveBeenCalled()
  expect(screen.getByRole('status').textContent).toContain('12:00 – 13:00')
})

it.each(['cancel', 'lost capture', 'escape'])('restores the draft on %s', (event) => {
  const { handle, onChange } = setup()
  const target = { ...pointer, clientY: 230 }
  fireEvent.pointerDown(handle, pointer)
  fireEvent.pointerMove(handle, target)
  if (event === 'escape') fireEvent.keyDown(handle, { key: 'Escape' })
  if (event === 'cancel') fireEvent.pointerCancel(handle, target)
  if (event === 'lost capture') fireEvent.lostPointerCapture(handle, target)
  fireEvent.pointerUp(handle, target)
  expect(onChange).not.toHaveBeenCalled()
  expect(screen.getByRole('status').textContent).toContain('12:00 – 13:00')
})

it.each([
  [/Переместить бронь/, 225, '12:25', '13:25'],
  [/Сдвинуть начало/, 230, '12:30', '13:00'],
  [/Сдвинуть окончание/, 280, '12:00', '14:00'],
] as const)('edits with %s without colliding with itself', (part, clientY, start, end) => {
  const { handle, onChange } = setup({ editing: true, part })
  const mouse = { ...pointer, pointerType: 'mouse' }
  fireEvent.pointerDown(handle, mouse)
  fireEvent.pointerUp(handle, { ...mouse, clientY })
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ ...draft, start, end })
})

it('moves with arrow keys in five-minute steps or across visible days', () => {
  const { handle, onChange } = setup()
  fireEvent.keyDown(handle, { key: 'ArrowUp' })
  expect(onChange).toHaveBeenLastCalledWith({ ...draft, start: '11:55', end: '12:55' })
  fireEvent.keyDown(handle, { key: 'ArrowRight' })
  expect(onChange).toHaveBeenLastCalledWith({ ...draft, date: tomorrow })
})

it('prevents changes during saving', () => {
  const { handle, onChange } = setup({ saving: true })
  fireEvent.pointerDown(handle, pointer)
  fireEvent.pointerUp(handle, { ...pointer, clientY: 240 })
  fireEvent.keyDown(handle, { key: 'ArrowUp' })
  expect(onChange).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: /Resize/ })).toBeNull()
})
