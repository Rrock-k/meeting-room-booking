// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useCalendarNavigation } from './useCalendarNavigation'

const friday = '2026-12-18'

it('keeps the three-day window stable while an active booking changes day', () => {
  const initialProps: { activeDay?: string } = {}
  const { result, rerender } = renderHook(
    ({ activeDay }: { activeDay?: string }) => useCalendarNavigation(friday, false, activeDay),
    { initialProps },
  )
  act(() => result.current.goTo({ day: friday, view: 3 }))
  rerender({ activeDay: '2026-12-19' })
  act(() => result.current.focusDay('2026-12-19'))
  expect(result.current.selectedDate).toBe('2026-12-19')
  expect(result.current.days).toEqual([friday, '2026-12-19', '2026-12-20'])
  rerender({})
  expect(result.current.days[0]).toBe(friday)
})

it('scrolls a week by individual days and pages from the new window', () => {
  const { result } = renderHook(() => useCalendarNavigation(friday, false))
  act(() => result.current.goTo({ day: friday, view: 7 }))
  expect(result.current.days[0]).toBe('2026-12-14')
  act(() => result.current.goTo(result.current.scrollDestination(2)))
  expect(result.current.days[0]).toBe('2026-12-16')
  act(() => result.current.goTo(result.current.pageDestination(1)))
  expect(result.current.days[0]).toBe('2026-12-23')
})
