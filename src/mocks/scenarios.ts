import { delay } from 'msw'

export function createScenarios(now?: Date) {
  return {
    delayMs: 0,
    nextDelayMs: 0,
    now,
    conflictOnce: false,
    simulateCreateConflicts: false,
    failNextRead: false,
    failNextWrite: false,
  }
}

export async function shouldFail(
  scenarios: ReturnType<typeof createScenarios>,
  flag: 'failNextRead' | 'failNextWrite',
) {
  const fail = scenarios[flag]
  scenarios[flag] = false
  const latency = scenarios.nextDelayMs || scenarios.delayMs
  scenarios.nextDelayMs = 0
  if (latency > 0) await delay(latency)
  return fail
}
