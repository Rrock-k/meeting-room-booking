import { useState, useEffect } from 'react'

export function useMobile() {
  const [media] = useState(() => window.matchMedia('(max-width: 760px)'))
  const [mobile, setMobile] = useState(media.matches)
  useEffect(() => {
    const update = () => setMobile(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [media])
  return mobile
}
