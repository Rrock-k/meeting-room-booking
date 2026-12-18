import { useState } from 'react'
import { ApiError } from '@/api/errors'
import type { Booking, BookingDraft } from '@/domain/booking'
import { defaultBookingColor, pickBookingColor, type BookingColor } from '@/domain/bookingColor'
import { useDeleteBooking, useSaveBooking } from '../queries'
import type { Panel } from './BookingPanel'

type EditorState =
  | { kind: 'details'; original: Booking }
  | {
    kind: 'draft'
    original?: Booking
    draft: BookingDraft
    colorSeed: number
    conflictDraftId?: string
    dirty: boolean
    error?: string
  }

function saveMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 409) return 'Это время только что заняли. Выберите другой интервал.'
    if (error.status === 404) return 'Эта бронь больше не существует.'
    if (error.status === 422) return 'Это время недоступно. Выберите другое.'
  }
  return 'Не удалось сохранить бронь. Попробуйте ещё раз.'
}

function hasChanges(draft: BookingDraft, original?: Booking) {
  return !original ||
    draft.date !== original.date ||
    draft.start !== original.start ||
    draft.end !== original.end ||
    (draft.title ?? '') !== (original.title ?? '') ||
    (draft.color ?? defaultBookingColor) !== (original.color ?? defaultBookingColor)
}

export function useBookingEditor(simulateConflict: boolean) {
  const [state, setState] = useState<EditorState>()
  const saveBooking = useSaveBooking()
  const deleteBooking = useDeleteBooking()
  const editing = state?.kind === 'draft' ? state : undefined
  const original = state?.original
  const writing = saveBooking.isPending || deleteBooking.isPending

  function panelFor(bookings: readonly Booking[]): Panel | undefined {
    if (!state) return undefined
    if (!editing) return { original }

    const { draft, colorSeed, error } = editing
    const color = draft.color ?? (original
      ? original.color ?? defaultBookingColor
      : pickBookingColor(draft.date, bookings, colorSeed))
    return { original, draft: { ...draft, color }, error }
  }

  function showDetails(booking: Booking) {
    setState({ kind: 'details', original: booking })
  }

  function startDraft(draft: BookingDraft) {
    setState({
      kind: 'draft',
      draft,
      colorSeed: Math.random(),
      conflictDraftId: simulateConflict ? crypto.randomUUID() : undefined,
      dirty: false,
    })
  }

  function editBooking(booking: Booking) {
    const { date, start, end, title, color } = booking
    setState({
      kind: 'draft',
      original: booking,
      draft: { date, start, end, title, color },
      colorSeed: 0,
      dirty: false,
    })
  }

  function updateDraft(value: BookingDraft, chosenColor?: BookingColor) {
    setState((current) => {
      if (current?.kind !== 'draft') return current
      // An automatic color is a preview, not a manual choice.
      const draft = { ...value, color: chosenColor ?? current.draft.color }
      return { ...current, draft, dirty: hasChanges(draft, current.original), error: undefined }
    })
  }

  function save(draft: BookingDraft, onSuccess: (booking: Booking) => void) {
    if (!editing || writing) return
    saveBooking.mutate(
      { draft, original, conflictDraftId: editing.conflictDraftId },
      {
        onSuccess,
        onError(error) {
          setState((current) => current?.kind === 'draft'
            ? { ...current, error: saveMessage(error) }
            : current)
        },
      },
    )
  }

  function remove(onSuccess: () => void) {
    if (original && !writing) deleteBooking.mutate(original, { onSuccess })
  }

  return {
    activeDay: editing?.draft.date ?? original?.date,
    open: !!state,
    editing: !!editing,
    dirty: editing?.dirty ?? false,
    writing,
    saving: saveBooking.isPending,
    saveFailed: saveBooking.isError,
    deleting: deleteBooking.isPending,
    deleteFailed: deleteBooking.isError,
    panelFor,
    showDetails,
    startDraft,
    editBooking,
    updateDraft,
    clear: () => setState(undefined),
    resetDelete: deleteBooking.reset,
    save,
    remove,
  }
}
