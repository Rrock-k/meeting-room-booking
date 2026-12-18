import styles from './CalendarHeader.module.css'
import { IconButton } from '@/components/IconButton'
import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, PanelLeft, Plus } from 'lucide-react'
import { Popover, PopoverPopup, PopoverTrigger } from '@/components/ui/popover'
import { dayLabel, localDay } from './dates'
import { TestModes, type TestModesProps } from '@/testing/TestModes'
import { MonthCalendar } from './MonthCalendar'

type Props = {
  date: string
  today: string
  count: number
  showSidebarButton: boolean
  mobile: boolean
  testing?: TestModesProps
  canCreate: boolean
  onOpenSidebar: () => void
  onCreate: () => void
  onDate: (day: string) => void
  onCount: (count: number) => void
  onPage: (direction: number) => void
}

export function CalendarHeader(props: Props) {
  const { date, today, mobile, onOpenSidebar, onPage, onDate, count } = props
  const [open, setOpen] = useState(false)
  return (
    <header className={styles.toolbar} data-calendar-navigation>
      {props.showSidebarButton && (
        <IconButton aria-label="Открыть боковой календарь" onClick={onOpenSidebar}>
          <PanelLeft />
        </IconButton>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger className={styles.month}>
          {dayLabel(date, { month: 'long', year: 'numeric' })}
          <ChevronDown size={15} />
        </PopoverTrigger>
        <PopoverPopup align="start">
          <MonthCalendar
            date={date}
            today={today}
            onDate={(value) => {
              onDate(value)
              setOpen(false)
            }}
          />
          {mobile && props.testing && <TestModes {...props.testing} />}
        </PopoverPopup>
      </Popover>
      <div className={styles.tools}>
        {!mobile && (
          <label className={`${styles.tool} ${styles.view}`}>
            <select
              aria-label="Вид календаря"
              value={count}
              onChange={(event) => props.onCount(Number(event.target.value))}
            >
              <option value="1">День</option>
              <option value="3">3 дня</option>
              <option value="7">Неделя</option>
            </select>
            <ChevronDown size={14} />
          </label>
        )}
        <button className={styles.tool} aria-label="Сегодня" onClick={() => onDate(today)}>
          {mobile ? localDay(today).getDate() : 'Сегодня'}
        </button>
        {!mobile && (
          <>
            <IconButton aria-label="Предыдущий период" onClick={() => onPage(-1)}>
              <ChevronLeft />
            </IconButton>
            <IconButton aria-label="Следующий период" onClick={() => onPage(1)}>
              <ChevronRight />
            </IconButton>
          </>
        )}
        <IconButton
          aria-label="Новая бронь"
          title="Новая бронь"
          onClick={props.onCreate}
          disabled={!props.canCreate}
        >
          <Plus />
        </IconButton>
      </div>
    </header>
  )
}
