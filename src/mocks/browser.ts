import { setupWorker } from 'msw/browser'
import { createBookingMock } from './handlers'
import { seedBookings } from './seed'

const mock = createBookingMock(window.location.origin)
const worker = setupWorker(...mock.handlers)

export function setConflictSimulation(enabled: boolean) {
  mock.scenarios.simulateCreateConflicts = enabled
}

export async function startMockApi({
  today,
  simulateConflict,
}: {
  today: string
  simulateConflict: boolean
}) {
  mock.reset(seedBookings(today))
  setConflictSimulation(simulateConflict)
  await worker.start({ onUnhandledFrame: 'bypass' })
}
