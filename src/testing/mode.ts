import { useEffect, useState } from 'react'
import { dateKey, shiftDay } from '../bookings/dates'

export type TestMode = 'normal' | 'test' | 'conflict'

export type BookingDemo = {
  initialMode: TestMode
  initialDate?: string
  setConflictSimulation: (enabled: boolean) => void
}

function modeFromLocation(): TestMode {
  const scenario = new URLSearchParams(window.location.search).get('scenario')
  return scenario === 'conflict' || scenario === 'test' ? scenario : 'normal'
}

export async function startBookingDemo(): Promise<BookingDemo> {
  const { startMockApi, setConflictSimulation } = await import('../mocks/browser')
  const today = dateKey(new Date())
  const initialMode = modeFromLocation()
  await startMockApi({ today, simulateConflict: initialMode === 'conflict' })

  return {
    initialMode,
    initialDate: initialMode === 'normal' ? undefined : shiftDay(today, 1),
    setConflictSimulation,
  }
}

export function useTestMode({ initialMode, setConflictSimulation }: BookingDemo) {
  const [mode, setMode] = useState(initialMode)

  useEffect(() => {
    function restoreMode() {
      const next = modeFromLocation()
      setConflictSimulation(next === 'conflict')
      setMode(next)
    }
    window.addEventListener('popstate', restoreMode)
    return () => window.removeEventListener('popstate', restoreMode)
  }, [setConflictSimulation])

  function onChange(next: TestMode) {
    if (mode === next) return
    const url = new URL(window.location.href)
    if (next === 'normal') url.searchParams.delete('scenario')
    else url.searchParams.set('scenario', next)

    window.history.pushState(null, '', url)
    setConflictSimulation(next === 'conflict')
    setMode(next)
  }

  return { mode, onChange }
}
