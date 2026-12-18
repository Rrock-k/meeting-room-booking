import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { App } from './App'
import { startBookingDemo } from './testing/mode'
import './styles.css'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Missing application root')
const root = createRoot(rootElement)

async function start() {
  root.render(
    <p role="status" className="p-5 text-muted-foreground">
      Открываем календарь…
    </p>,
  )
  try {
    const demo = await startBookingDemo()
    const client = new QueryClient()
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <App demo={demo} />
        </QueryClientProvider>
      </StrictMode>,
    )
  } catch (error) {
    console.error('Could not start the calendar', error)
    root.render(
      <div role="alert" className="p-5">
        Не удалось открыть календарь.{' '}
        <button className="underline" onClick={start}>
          Попробовать ещё раз
        </button>
      </div>,
    )
  }
}

void start()
