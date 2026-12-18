import styles from './BookingForm.module.css'
import { BookingColorPicker } from './BookingColorPicker'
import { defaultBookingColor, type BookingColor } from '@/domain/bookingColor'
import fields from './BookingFields.module.css'
import { ArrowRight, ChevronDown, CircleAlert, Trash2, X } from 'lucide-react'
import { IconButton } from '@/components/IconButton'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import {
  getAvailableStartTimes,
  getAvailableEndTimes,
  validateBooking,
  type BookingContext,
  type BookingDraft,
} from '@/domain/booking'
import { parseTime } from '@/domain/time'
import { dateKey } from '../dates'

type Props = {
  draft: BookingDraft
  dragPreview?: BookingDraft
  context: BookingContext
  onChange: (draft: BookingDraft) => void
  onColorChange: (color: BookingColor) => void
  unavailable: boolean
  onSave: () => void
  onDelete: () => void
  onCancel: () => void
  error?: string
  saving: boolean
}

export function BookingForm({
  draft,
  dragPreview,
  context,
  onChange,
  onColorChange,
  unavailable,
  onSave,
  onDelete,
  onCancel,
  saving,
  error,
}: Props) {
  const visibleDraft = dragPreview ?? draft
  const { date, start, end } = visibleDraft
  const starts = getAvailableStartTimes(date, context)
  const ends = getAvailableEndTimes(date, start, context)
  const issue = validateBooking(visibleDraft, context)
  const duration = parseTime(end)! - parseTime(start)!
  const message =
    !saving &&
    (error ||
      (!starts.length
        ? 'В этот день нет свободного времени.'
        : issue === 'conflict'
          ? 'Это время уже занято. Выберите другое.'
          : issue
            ? 'Выберите свободное время.'
            : ''))

  function changeStart(day: string, time: string) {
    const choices = getAvailableEndTimes(day, time, context)
    const sameLength = choices.find((choice) => parseTime(choice)! - parseTime(time)! === duration)
    onChange({ ...draft, date: day, start: time, end: sameLength ?? choices.at(-1) ?? end })
  }

  return (
    <form
      className={styles.form}
      aria-busy={saving}
      onSubmit={(event) => {
        event.preventDefault()
        if (!saving && !unavailable && !dragPreview && !issue) onSave()
      }}
    >
      <div className={styles.titleRow}>
        <input
          data-booking-focus=""
          className={styles.titleField}
          aria-label="Название встречи"
          placeholder="Добавить название"
          value={draft.title ?? ''}
          disabled={saving || !!dragPreview}
          onChange={(event) => onChange({ ...draft, title: event.target.value })}
        />
        <IconButton aria-label="Закрыть" title="Закрыть" onClick={onCancel} disabled={saving}>
          <X aria-hidden />
        </IconButton>
      </div>
      <label className={styles.field}>
        <span className={styles.label}>Дата</span>
        <input
          type="date"
          aria-label="Дата"
          value={date}
          min={dateKey(context.now)}
          disabled={saving || !!dragPreview}
          onChange={(event) => {
            const day = event.target.value
            if (!day) return
            const times = getAvailableStartTimes(day, context)
            changeStart(day, times.includes(start) ? start : (times[0] ?? start))
          }}
        />
      </label>
      <div className={styles.field}>
        <div className={styles.label}>
          Время <span className={styles.duration}>{duration} мин</span>
        </div>
        <div className={styles.timeRange}>
          <TimeSelect
            label="Время начала"
            value={start}
            options={starts}
            disabled={saving || unavailable || !!dragPreview}
            onChange={(value) => changeStart(date, value)}
          />
          <ArrowRight size={15} aria-hidden />
          <TimeSelect
            label="Время окончания"
            value={end}
            options={ends}
            disabled={saving || unavailable || !!dragPreview}
            onChange={(value) => onChange({ ...draft, end: value })}
          />
        </div>
      </div>
      <BookingColorPicker
        value={draft.color ?? defaultBookingColor}
        disabled={saving || !!dragPreview}
        onChange={onColorChange}
      />
      {message && (
        <p role="alert" className={styles.problem}>
          <CircleAlert />
          {message}
        </p>
      )}
      <footer className={fields.actions}>
        {context.original && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Удалить бронь"
            className={fields.delete}
            onClick={onDelete}
            disabled={saving}
          >
            <Trash2 />
          </Button>
        )}
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Отмена
        </Button>
        <Button type="submit" disabled={!!issue || saving || unavailable || !!dragPreview}>
          {saving ? (
            <span role="status" className={styles.saving}>
              <Spinner aria-hidden />
              Сохраняем…
            </span>
          ) : context.original ? (
            'Сохранить'
          ) : (
            'Создать'
          )}
        </Button>
      </footer>
    </form>
  )
}

type TimeSelectProps = {
  label: string
  value: string
  options: string[]
  disabled: boolean
  onChange: (value: string) => void
}

function TimeSelect({ label, value, options, disabled, onChange }: TimeSelectProps) {
  return (
    <div className={styles.time}>
      <select
        aria-label={label}
        value={value}
        disabled={disabled || !options.length}
        onChange={(event) => onChange(event.target.value)}
      >
        {!options.includes(value) && <option disabled>{value}</option>}
        {options.map((time) => (
          <option key={time}>{time}</option>
        ))}
      </select>
      <ChevronDown size={15} aria-hidden />
    </div>
  )
}
