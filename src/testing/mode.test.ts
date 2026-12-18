// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { dateKey, shiftDay } from '../bookings/dates'
import { startMockApi, setConflictSimulation } from '../mocks/browser'
import { startBookingDemo, useTestMode } from './mode'

vi.mock('../mocks/browser', () => ({
  startMockApi: vi.fn(),
  setConflictSimulation: vi.fn(),
}))

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  vi.clearAllMocks()
})

it('starts a conflict deep link on tomorrow with the simulation already enabled', async () => {
  window.history.replaceState(null, '', '/?scenario=conflict')
  const today = dateKey(new Date())
  const demo = await startBookingDemo()

  expect(startMockApi).toHaveBeenCalledWith({ today, simulateConflict: true })
  expect(demo.initialMode).toBe('conflict')
  expect(demo.initialDate).toBe(shiftDay(today, 1))
})

it('keeps the URL, control and mock aligned on mode changes and history traversal', async () => {
  window.history.replaceState(null, '', '/?other=keep#calendar')
  const demo = await startBookingDemo()
  expect(demo.initialDate).toBeUndefined()
  const { result } = renderHook(() => useTestMode(demo))

  act(() => result.current.onChange('conflict'))
  expect(result.current.mode).toBe('conflict')
  expect(window.location.search).toBe('?other=keep&scenario=conflict')
  expect(window.location.hash).toBe('#calendar')
  expect(setConflictSimulation).toHaveBeenLastCalledWith(true)

  act(() => {
    window.history.replaceState(null, '', '/?other=keep&scenario=test#calendar')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  expect(result.current.mode).toBe('test')
  expect(setConflictSimulation).toHaveBeenLastCalledWith(false)

  act(() => result.current.onChange('normal'))
  expect(window.location.search).toBe('?other=keep')
})
