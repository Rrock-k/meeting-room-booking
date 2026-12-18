import { PanelLeft } from 'lucide-react'
import { IconButton } from '@/components/IconButton'
import { TestModes, type TestModesProps } from '@/testing/TestModes'
import { MonthCalendar } from './MonthCalendar'
import styles from './CalendarSidebar.module.css'

type Props = {
  disabled: boolean
  collapsed: boolean
  date: string
  today: string
  days: string[]
  testing?: TestModesProps
  onDate: (day: string) => void
  onClose: () => void
}

export function CalendarSidebar({ disabled, collapsed, date, today, days, testing, onDate, onClose }: Props) {
  return (
    <nav
      data-calendar-navigation
      data-collapsed={collapsed}
      inert={collapsed || disabled}
      aria-label="Боковой календарь"
      className={styles.sidebar}
    >
      <div className={styles.sideTop}>
        <IconButton aria-label="Скрыть боковой календарь" onClick={onClose}>
          <PanelLeft />
        </IconButton>
        <h1>Переговорная</h1>
      </div>
      <MonthCalendar date={date} today={today} days={days} onDate={onDate} />
      {testing && (
        <div className={styles.testing}>
          <TestModes {...testing} />
        </div>
      )}
    </nav>
  )
}
