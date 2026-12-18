import { useState } from 'react'

// Keep the closing panel's content stable until its exit transition finishes.
export function useLastDefined<T>(value: T | undefined) {
  const [last, setLast] = useState(value)
  if (value !== undefined && value !== last) setLast(value)
  return value ?? last
}
