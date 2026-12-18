import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PropsWithChildren } from 'react'

export function createQueryWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity } },
  })

  function wrapper({ children }: PropsWithChildren) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }

  return { client, wrapper }
}
