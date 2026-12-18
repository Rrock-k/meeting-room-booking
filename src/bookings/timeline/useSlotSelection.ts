import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  bookingRules,
  getAvailableEndTimes,
  getAvailableStartTimes,
  type BookingContext,
  type BookingDraft,
} from '@/domain/booking'
import { formatTime, parseTime } from '@/domain/time'
import { DAY_MINUTES } from './interval'
import type { PanPhase } from './useTimelineScroll'

const { OPENS_AT, MIN_DURATION, TIME_STEP } = bookingRules
type Gesture = {
  x: number
  y: number
  start?: string
  end?: string
  dragging: boolean
  panning?: boolean
  moved: boolean
  timer?: number
}

type Options = {
  date: string
  past: boolean
  context: BookingContext
  onDraft?: (draft: BookingDraft) => void
  onPan?: (distance: number, phase: PanPhase) => void
}

export function useSlotSelection({ date, past, context, onDraft, onPan }: Options) {
  const column = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const skipClick = useRef(false)
  const [preview, setPreview] = useState<BookingDraft>()
  useEffect(() => {
    const element = column.current!
    // Only take over native vertical scrolling after a long press.
    function preventScroll(event: TouchEvent) {
      if (gesture.current?.dragging && event.cancelable) event.preventDefault()
    }
    element.addEventListener('touchmove', preventScroll, { passive: false })
    return () => {
      element.removeEventListener('touchmove', preventScroll)
      clearTimeout(gesture.current?.timer)
    }
  }, [])

  function minuteAt(y: number) {
    const rect = column.current!.getBoundingClientRect()
    const raw = OPENS_AT + ((y - rect.top) / rect.height) * DAY_MINUTES
    return Math.round(raw / TIME_STEP) * TIME_STEP
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return
    skipClick.current = false
    const target = (event.target as HTMLElement).closest('button')
    const action: Gesture = { x: event.clientX, y: event.clientY, dragging: false, moved: false }
    gesture.current = action
    const surface = target ?? event.currentTarget
    surface.setPointerCapture(event.pointerId)
    if (target || past || !onDraft) return

    const minute = minuteAt(event.clientY)
    // A tap anywhere inside the last half hour of a free gap can select that half hour.
    const start = getAvailableStartTimes(date, context)
      .reverse()
      .find((time) => {
        const offset = minute - parseTime(time)!
        return offset >= 0 && offset < MIN_DURATION
      })
    if (!start) return
    action.start = start
    action.end = formatTime(parseTime(start)! + MIN_DURATION)
    if (event.pointerType === 'touch') {
      action.timer = window.setTimeout(() => {
        action.dragging = true
        setPreview({ date, start, end: action.end! })
      }, 330)
    }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const action = gesture.current
    if (!action || !event.isPrimary) return
    const dx = event.clientX - action.x
    const dy = event.clientY - action.y
    if (Math.hypot(dx, dy) > 7) {
      action.moved = true
      clearTimeout(action.timer)
      if (!action.dragging && onPan && Math.abs(dx) > Math.abs(dy) * 1.4) action.panning = true
      if (
        action.start &&
        !action.panning &&
        event.pointerType !== 'touch' &&
        Math.abs(dy) > Math.abs(dx)
      )
        action.dragging = true
    }
    if (action.panning) {
      onPan?.(dx, 'move')
      return
    }
    if (!action.dragging || !action.start) return
    const ends = getAvailableEndTimes(date, action.start, context)
    const end = minuteAt(event.clientY)
    action.end = ends.find((time) => parseTime(time)! >= end) ?? ends.at(-1)
    if (action.end) setPreview({ date, start: action.start, end: action.end })
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const action = gesture.current
    if (!action || !event.isPrimary) return
    gesture.current = null
    clearTimeout(action.timer)
    setPreview(undefined)
    skipClick.current = action.moved
    const cancelled = event.type === 'pointercancel' || event.type === 'lostpointercapture'
    if (action.panning) {
      onPan?.(event.clientX - action.x, cancelled ? 'cancel' : 'end')
    } else if (!cancelled && action.start && action.end && (!action.moved || action.dragging)) {
      onDraft?.({ date, start: action.start, end: action.end })
    }
  }

  return {
    preview,
    allowClick: (detail: number) => !detail || !skipClick.current,
    handlers: {
      ref: column,
      onPointerDown: begin,
      onPointerMove: move,
      onPointerUp: finish,
      onPointerCancel: finish,
      onLostPointerCapture: finish,
    },
  }
}
