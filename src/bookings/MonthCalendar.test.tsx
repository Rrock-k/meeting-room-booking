// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MonthCalendar } from './MonthCalendar'

afterEach(cleanup)

it('browses across the year boundary and returns to the current month without selecting a day', () => {
  const onDate = vi.fn()
  render(<MonthCalendar date="2026-12-31" today="2026-11-01" onDate={onDate} />)
  fireEvent.click(screen.getByRole('button', { name: 'Следующий месяц' }))
  expect(screen.getAllByText(/январь 2027/i).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: 'Предыдущий месяц' }))
  expect(screen.getAllByText(/декабрь 2026/i).length).toBeGreaterThan(0)
  fireEvent.click(screen.getByRole('button', { name: 'Вернуться к текущему месяцу' }))
  expect(screen.getAllByText(/ноябрь 2026/i).length).toBeGreaterThan(0)
  expect(onDate).not.toHaveBeenCalled()
})
