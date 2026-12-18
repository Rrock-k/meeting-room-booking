import { useEffect, useState } from 'react'
import { BookingPage } from './bookings/BookingPage'
import { useTestMode, type BookingDemo } from './testing/mode'

const MINUTE_MS = 60_000

export function App({ demo }: { demo: BookingDemo }) {
  const [now, setNow] = useState(() => new Date())
  const testing = useTestMode(demo)

  useEffect(() => {
    let timer: number

    function updateClock() {
      const current = new Date()
      setNow(current)
      window.clearTimeout(timer)
      timer = window.setTimeout(updateClock, MINUTE_MS - (current.getTime() % MINUTE_MS) + 1)
    }

    updateClock()
    window.addEventListener('focus', updateClock)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', updateClock)
    }
  }, [])

  return <BookingPage now={now} initialDate={demo.initialDate} testing={testing} />
}
