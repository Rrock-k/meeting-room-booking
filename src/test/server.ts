import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { createBookingMock } from '../mocks/handlers'

export const origin = globalThis.location?.origin ?? 'http://localhost'
export const mock = createBookingMock(origin)
export const server = setupServer(...mock.handlers)

export function useMockServer() {
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
  afterEach(() => {
    server.resetHandlers()
    mock.reset()
  })
  afterAll(() => server.close())
}
