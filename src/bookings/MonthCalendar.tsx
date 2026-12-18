import { ru } from '@daypicker/react/locale/ru'
import { useState } from 'react'
import { ChevronDown, ChevronUp, Undo2 } from 'lucide-react'
import { IconButton } from '@/components/IconButton'
import { Calendar } from '@/components/ui/calendar'
import { dateKey, dayLabel, localDay } from './dates'
import styles from './MonthCalendar.module.css'

type Props = {
  date: string
  today: string
  days?: string[]
  onDate: (date: string) => void
}

export function MonthCalendar({ date, today, days, onDate }: Props) {
  const [browsing, setBrowsing] = useState<{ from: string; month: Date }>()
  const month = browsing?.from === date ? browsing.month : localDay(date)

  function showMonth(next: Date) {
    setBrowsing({ from: date, month: next })
  }

  function shiftMonth(step: number) {
    showMonth(new Date(month.getFullYear(), month.getMonth() + step, 1, 12))
  }

  return (
    <div className={styles.monthCalendar}>
      <div className={styles.toolbar}>
        <span className={styles.caption} aria-live="polite">
          {dayLabel(dateKey(month), { month: 'long', year: 'numeric' })}
        </span>
        <IconButton
          aria-label="Вернуться к текущему месяцу"
          title="Вернуться к текущему месяцу"
          onClick={() => showMonth(localDay(today))}
        >
          <Undo2 />
        </IconButton>
        <IconButton aria-label="Предыдущий месяц" title="Предыдущий месяц" onClick={() => shiftMonth(-1)}>
          <ChevronUp />
        </IconButton>
        <IconButton aria-label="Следующий месяц" title="Следующий месяц" onClick={() => shiftMonth(1)}>
          <ChevronDown />
        </IconButton>
      </div>
      <Calendar
        className={styles.calendar}
        classNames={{ month_caption: 'hidden' }}
        mode="single"
        month={month}
        onMonthChange={showMonth}
        hideNavigation
        selected={localDay(date)}
        today={localDay(today)}
        locale={ru}
        weekStartsOn={1}
        modifiers={{ visible: days?.map(localDay) ?? [] }}
        modifiersClassNames={{ visible: styles.visibleDate! }}
        onSelect={(value) => {
          if (value) onDate(dateKey(value))
        }}
      />
    </div>
  )
}
