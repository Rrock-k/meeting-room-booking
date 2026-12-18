import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { bookingRules, validateBooking, type BookingContext, type BookingDraft } from '@/domain/booking'
import { adjustDraft, DAY_MINUTES, type DraftPart } from './interval'

export type DraftOptions = {
  draft: BookingDraft
  context: BookingContext
  days: string[]
  grid: RefObject<HTMLDivElement | null>
  scroll: RefObject<HTMLDivElement | null>
  bottomInset?: number
  disabled: boolean
  onChange: (draft: BookingDraft) => void
  onDragPreview?: (draft: BookingDraft | undefined) => void
}

const SCROLL_EDGE = 28
const SCROLL_STEP = 7

type Drag = {
  part: DraftPart
  pointerId: number
  originY: number
  x: number
  y: number
}

export function useDraftDrag({
  draft,
  days,
  context,
  grid,
  scroll,
  bottomInset = 0,
  onChange,
  onDragPreview,
  disabled,
}: DraftOptions) {
  const active = useRef<Drag | null>(null)
  const frame = useRef<number>(0)
  const [preview, setPreview] = useState<BookingDraft>()

  useEffect(() => () => {
    cancelAnimationFrame(frame.current)
    if (active.current) onDragPreview?.(undefined)
  }, [onDragPreview])

  function cancel() {
    cancelAnimationFrame(frame.current)
    onDragPreview?.(undefined)
    active.current = null
    setPreview(undefined)
  }

  function candidate(drag: Drag) {
    const rect = grid.current!.getBoundingClientRect()
    const delta = ((drag.y - rect.top - drag.originY) / rect.height) * DAY_MINUTES
    const column = Math.floor(((drag.x - rect.left) / rect.width) * days.length)
    const day = days[Math.min(days.length - 1, Math.max(0, column))]
    return adjustDraft(draft, context, drag.part, delta, day)
  }

  // Recompute the offset as the grid scrolls, even with a stationary finger.
  function update() {
    const drag = active.current
    const viewport = scroll.current
    if (!drag || !viewport) return
    const { top, bottom } = viewport.getBoundingClientRect()
    const speed =
      drag.y < top + SCROLL_EDGE
        ? -SCROLL_STEP
        : drag.y > bottom - bottomInset - SCROLL_EDGE
          ? SCROLL_STEP
          : 0
    const before = viewport.scrollTop
    if (speed) viewport.scrollTop += speed
    if (viewport.scrollTop !== before) frame.current = requestAnimationFrame(update)
    const next = candidate(drag)
    setPreview(next)
    onDragPreview?.(next)
  }

  function commit(next: BookingDraft) {
    const issue = validateBooking(next, context)
    if (disabled || (issue && issue !== 'conflict')) return
    if (next.date !== draft.date || next.start !== draft.start || next.end !== draft.end) onChange(next)
  }

  function begin(event: PointerEvent<HTMLButtonElement>, part: DraftPart) {
    if (disabled || active.current || event.button !== 0 || !event.isPrimary) return
    event.currentTarget.focus({ preventScroll: true })
    event.currentTarget.setPointerCapture(event.pointerId)
    active.current = {
      part,
      pointerId: event.pointerId,
      originY: event.clientY - grid.current!.getBoundingClientRect().top,
      x: event.clientX,
      y: event.clientY,
    }
  }

  function move(event: PointerEvent) {
    const drag = active.current
    if (!drag || drag.pointerId !== event.pointerId) return
    drag.x = event.clientX
    drag.y = event.clientY
    cancelAnimationFrame(frame.current)
    update()
  }

  function finish(event: PointerEvent) {
    const drag = active.current
    if (!drag || drag.pointerId !== event.pointerId) return
    cancel()
    if (event.type !== 'pointerup') return
    const { left, right } = grid.current!.getBoundingClientRect()
    if (drag.part === 'move' && (event.clientX < left || event.clientX > right)) return
    commit(candidate({ ...drag, x: event.clientX, y: event.clientY }))
  }

  function keyDown(event: KeyboardEvent, part: DraftPart) {
    if (event.key === 'Escape' && active.current) {
      event.preventDefault()
      event.stopPropagation()
      cancel()
      return
    }
    if (active.current || disabled) return
    const horizontal = event.key === 'ArrowRight' || event.key === 'ArrowLeft'
    const vertical = event.key === 'ArrowDown' || event.key === 'ArrowUp'
    if (!vertical && !(horizontal && part === 'move')) return
    event.preventDefault()
    const direction = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1
    const day = horizontal ? days[days.indexOf(draft.date) + direction] : draft.date
    const delta = horizontal ? 0 : direction * bookingRules.TIME_STEP
    if (day) commit(adjustDraft(draft, context, part, delta, day))
  }

  function controls(part: DraftPart) {
    return {
      disabled,
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => begin(event, part),
      onPointerMove: move,
      onPointerUp: finish,
      onPointerCancel: finish,
      onLostPointerCapture: finish,
      onKeyDown: (event: KeyboardEvent) => keyDown(event, part),
    }
  }

  return { controls, value: preview ?? draft, dragging: !!preview }
}
