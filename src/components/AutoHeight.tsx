import { useLayoutEffect, useRef, type ReactNode } from 'react'
import styles from './AutoHeight.module.css'

export function AutoHeight({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const outer = container.current!
    const inner = content.current!
    if (typeof ResizeObserver === 'undefined') return
    const measure = () => {
      outer.style.height = `${inner.offsetHeight}px`
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(inner)
    return () => observer.disconnect()
  }, [])

  return (
    <div className={styles.container} ref={container}>
      <div className={styles.content} ref={content}>
        {children}
      </div>
    </div>
  )
}
