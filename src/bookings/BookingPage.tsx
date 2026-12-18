import { useState, type MouseEvent } from 'react'
import {
  getAvailableEndTimes,
  getAvailableStartTimes,
  validateBooking,
  type Booking,
  type BookingDraft,
} from '@/domain/booking'
import type { BookingColor } from '@/domain/bookingColor'
import type { TestModesProps } from '@/testing/TestModes'
import { CalendarHeader } from './CalendarHeader'
import { CalendarSidebar } from './CalendarSidebar'
import { dateKey } from './dates'
import { BookingPanel } from './editor/BookingPanel'
import { Confirmation } from './editor/Confirmation'
import { useBookingEditor } from './editor/useBookingEditor'
import { Schedule } from './timeline/Schedule'
import { useCalendarNavigation, type CalendarPosition } from './useCalendarNavigation'
import { useMobile } from './useMobile'
import { useSchedule } from './useSchedule'
import styles from './BookingPage.module.css'

type PendingConfirmation = { type: 'delete' } | { type: 'discard'; afterDiscard?: () => void }

type BookingPageProps = {
  now: Date
  initialDate?: string
  testing?: TestModesProps
}

export function BookingPage({ now, initialDate, testing }: BookingPageProps) {
  const today = dateKey(now)
  const mobile = useMobile()
  const editor = useBookingEditor(testing?.mode === 'conflict')
  const calendar = useCalendarNavigation(initialDate ?? today, mobile, editor.activeDay)
  const { days, count, selectedDate } = calendar
  const [collapsed, setCollapsed] = useState(false)
  const [sheetHeight, setSheetHeight] = useState(0)
  const [dragPreview, setDragPreview] = useState<BookingDraft>()
  const [confirm, setConfirm] = useState<PendingConfirmation>()

  const canScroll = !editor.editing && !confirm && !editor.writing
  const { records, adjacent, pendingDays, loading, failed, refreshing, retry } = useSchedule(days, canScroll)
  const panel = editor.panelFor(records)
  const { original, draft } = panel ?? {}
  const unavailable = loading || failed || (refreshing && editor.saveFailed)
  const busy = unavailable || editor.writing
  const context = { now, bookings: records }
  const newStart = getAvailableStartTimes(selectedDate, context)[0]

  function closeEditor() {
    editor.clear()
    setDragPreview(undefined)
    setConfirm(undefined)
  }

  function requestClose() {
    if (editor.writing) return
    if (editor.dirty) setConfirm({ type: 'discard' })
    else closeEditor()
  }

  function navigateTo(destination: CalendarPosition) {
    closeEditor()
    calendar.goTo(destination)
  }

  function requestNavigation(destination: CalendarPosition) {
    if (editor.writing) return
    if (editor.dirty) setConfirm({ type: 'discard', afterDiscard: () => calendar.goTo(destination) })
    else navigateTo(destination)
  }

  function selectDate(day: string) {
    requestNavigation({ day, view: calendar.view })
  }

  function openEditorAt(day: string, open: () => void) {
    if (editor.writing) return
    const activate = () => {
      calendar.focusDay(day)
      open()
    }
    if (editor.dirty) setConfirm({ type: 'discard', afterDiscard: activate })
    else activate()
  }

  function startDraft(value: BookingDraft) {
    openEditorAt(value.date, () => editor.startDraft(value))
  }

  function createBooking() {
    if (busy || !newStart) return
    const end = getAvailableEndTimes(selectedDate, newStart, context)[0]
    if (end) startDraft({ date: selectedDate, start: newStart, end })
  }

  function showBooking(booking: Booking) {
    openEditorAt(booking.date, () => editor.showDetails(booking))
  }

  function editBooking(booking: Booking) {
    openEditorAt(booking.date, () => editor.editBooking(booking))
  }

  function changeDraft(value: BookingDraft) {
    editor.updateDraft(value)
    calendar.focusDay(value.date)
  }

  function chooseColor(color: BookingColor) {
    if (draft) editor.updateDraft(draft, color)
  }

  function selectSlot(slot: BookingDraft) {
    if (busy) return
    if (draft) changeDraft({ ...slot, title: draft.title })
    else startDraft(slot)
  }

  function save() {
    if (!draft || busy || validateBooking(draft, { ...context, original })) return
    editor.save(draft, (saved) => {
      calendar.focusDay(saved.date)
      closeEditor()
    })
  }

  function confirmAction() {
    if (editor.writing || !confirm) return
    if (confirm.type === 'delete') editor.remove(closeEditor)
    else {
      closeEditor()
      confirm.afterDiscard?.()
    }
  }

  function handleOutsideClick(event: MouseEvent<HTMLDivElement>) {
    if (!original || !draft || confirm || editor.writing) return
    const target = event.target
    if (!(target instanceof Element) || !event.currentTarget.contains(target)) return
    if (target.closest('aside, [role="dialog"], [data-booking-draft], [data-booking-card], [data-calendar-navigation]')) return
    event.stopPropagation()
    event.preventDefault()
    requestClose()
  }

  return (
    <div
      className={styles.layout}
      onClickCapture={handleOutsideClick}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && editor.open && !confirm && !event.defaultPrevented) {
          requestClose()
        }
      }}
    >
      {!mobile && (
        <CalendarSidebar
          disabled={editor.writing}
          collapsed={collapsed}
          date={selectedDate}
          today={today}
          days={days}
          testing={testing}
          onDate={selectDate}
          onClose={() => setCollapsed(true)}
        />
      )}
      <main className={styles.schedule} inert={editor.writing}>
        <CalendarHeader
          date={selectedDate}
          today={today}
          count={count}
          mobile={mobile}
          testing={testing}
          showSidebarButton={collapsed && !mobile}
          canCreate={!busy && !!newStart}
          onOpenSidebar={() => setCollapsed(false)}
          onCreate={createBooking}
          onDate={selectDate}
          onCount={(view) => requestNavigation({ day: selectedDate, view })}
          onPage={(direction) => requestNavigation(calendar.pageDestination(direction))}
        />
        <Schedule
          days={days}
          now={now}
          bookings={records}
          adjacent={canScroll ? adjacent : undefined}
          original={original}
          draft={draft}
          bottomInset={mobile ? sheetHeight : 0}
          saving={editor.writing}
          failed={failed}
          loading={loading}
          pendingDays={pendingDays}
          refreshing={refreshing && !editor.writing}
          onRetry={retry}
          onDay={(day) => requestNavigation({ day, view: 1 })}
          onScrollDays={(offset) => requestNavigation(calendar.scrollDestination(offset))}
          onOpen={showBooking}
          onDraft={selectSlot}
          onDragPreview={setDragPreview}
        />
      </main>
      <BookingPanel
        panel={panel}
        dragPreview={draft ? dragPreview : undefined}
        saving={editor.saving}
        unavailable={unavailable}
        now={now}
        bookings={records}
        mobile={mobile}
        onHeightChange={setSheetHeight}
        onClose={requestClose}
        onChange={changeDraft}
        onColorChange={chooseColor}
        onSave={save}
        onDelete={() => {
          editor.resetDelete()
          setConfirm({ type: 'delete' })
        }}
        onEdit={editBooking}
      />
      <Confirmation
        action={confirm?.type}
        onCancel={() => setConfirm(undefined)}
        pending={editor.deleting}
        failed={editor.deleteFailed && confirm?.type === 'delete'}
        onConfirm={confirmAction}
      />
    </div>
  )
}
