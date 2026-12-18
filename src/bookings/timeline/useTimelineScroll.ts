import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'

import { shiftDay } from '../dates'

export type PanPhase = 'move' | 'end' | 'cancel'

export const SCROLL_DURATION = 200
const WHEEL_IDLE = 100
const SWIPE_THRESHOLD = 0.2
const EMPTY = { offset: 0, settling: false }

export function useTimelineScroll(
  range: string,
  count: number,
  enabled: boolean,
  onScrollDays: (days: number) => void,
) {
  const viewport = useRef<HTMLDivElement>(null)
  const pointerActive = useRef(false)
  const wheelActive = useRef(false)
  const wheelTimer = useRef<number>(undefined)
  const settleTimer = useRef<number>(undefined)
  const offset = useRef(0)
  const wheelTarget = useRef<string>(undefined)
  const [motion, setMotion] = useState(EMPTY)
  const commit = useRef(onScrollDays)
  useLayoutEffect(() => {
    commit.current = onScrollDays
  }, [onScrollDays])

  function reset() {
    wheelTarget.current = undefined
    clearTimeout(wheelTimer.current)
    clearTimeout(settleTimer.current)
    wheelTimer.current = undefined
    settleTimer.current = undefined
    pointerActive.current = false
    wheelActive.current = false
    offset.current = 0
  }

  useLayoutEffect(() => {
    if (enabled && wheelTarget.current === range) {
      wheelTarget.current = undefined
      return
    }
    reset()
    setMotion(EMPTY)
  }, [range, count, enabled])

  useEffect(() => reset, [])

  function move(value: number) {
    offset.current = Math.max(-count, Math.min(count, value))
    setMotion({ offset: offset.current, settling: false })
  }

  function settle() {
    const distance = Math.abs(offset.current)
    const days =
      distance < SWIPE_THRESHOLD ? 0 : Math.sign(offset.current) * Math.max(1, Math.round(distance))
    animate(-days)
  }

  function animate(days: number) {
    setMotion({ offset: -days, settling: true })
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    settleTimer.current = window.setTimeout(
      () => {
        reset()
        if (days) commit.current(days)
        setMotion(EMPTY)
      },
      reducedMotion ? 0 : SCROLL_DURATION,
    )
  }

  function pan(pixels: number, phase: PanPhase) {
    const width = viewport.current?.clientWidth
    if (!enabled || !width || wheelActive.current || settleTimer.current !== undefined) return
    pointerActive.current = phase === 'move'
    if (phase === 'cancel') {
      animate(0)
      return
    }
    move((pixels * count) / width)
    if (phase === 'end') settle()
  }

  const onWheel = useEffectEvent((event: WheelEvent) => {
    const width = viewport.current?.clientWidth
    if (!enabled || count === 1 || !width || event.ctrlKey) return
    const delta =
      event.shiftKey && !event.deltaX
        ? event.deltaY
        : Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : 0
    if (!delta) return
    event.preventDefault()
    if (pointerActive.current || settleTimer.current !== undefined) return
    const pixels = delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1)
    wheelActive.current = true
    const next = offset.current - (pixels * count) / width
    const pages = Math.trunc(-next / count)
    if (pages) {
      const step = pages * count
      // Re-center the rendered window without dropping the fractional wheel offset.
      const base = wheelTarget.current ?? range
      const target = shiftDay(base, step)
      wheelTarget.current = target
      commit.current(step)
      move(next + step)
    } else {
      move(next)
    }
    clearTimeout(wheelTimer.current)
    wheelTimer.current = window.setTimeout(() => {
      const distance = Math.abs(offset.current)
      const days = distance < SWIPE_THRESHOLD ? 0 : -Math.sign(offset.current) * Math.max(1, Math.round(distance))
      reset()
      if (days) commit.current(days)
      setMotion(EMPTY)
    }, WHEEL_IDLE)
  })

  const listen = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = listen.current
    if (!element) return
    const handleWheel = (event: WheelEvent) => onWheel(event)
    element.addEventListener('wheel', handleWheel, { passive: false })
    return () => element.removeEventListener('wheel', handleWheel)
  }, [])

  return { viewport, listen, motion, pan }
}
