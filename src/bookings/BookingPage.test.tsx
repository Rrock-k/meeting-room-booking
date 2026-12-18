// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
  waitForElementToBeRemoved,
} from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createQueryWrapper } from '@/test/render'
import { mock, useMockServer } from '@/test/server'
import { seedBookings } from '@/mocks/seed'
import { dateKey, dayLabel } from './dates'
import { BookingPage } from './BookingPage'
import { bookingsQuery } from './queries'
import type { TestMode } from '@/testing/mode'

useMockServer()

const now = new Date(2026, 11, 18, 11, 20)
const today = dateKey(now)

function renderCalendar(delayMs = 0, empty = false, mode: TestMode = 'normal') {
  const { client, wrapper } = createQueryWrapper()
  mock.reset(empty ? [] : seedBookings(today))
  mock.scenarios.now = now
  mock.scenarios.delayMs = delayMs
  mock.scenarios.simulateCreateConflicts = mode === 'conflict'
  return {
    ...render(<BookingPage now={now} testing={{ mode, onChange: vi.fn() }} />, { wrapper }),
    client,
  }
}

async function waitForCalendar() {
  await waitFor(() => expect(screen.queryByText('Загружаем бронирования…')).toBeNull())
}

function setViewport(mobile = false) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: mobile && query.includes('max-width: 760px'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
}

beforeEach(() => {
  setViewport()
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const outside = () => fireEvent.click(screen.getByRole('region', { name: 'Расписание переговорной' }))

async function openEditor() {
  renderCalendar()
  fireEvent.click(await screen.findByRole('button', { name: /Итоги недели/ }))
  const panel = screen.getByRole('complementary', { name: 'Детали брони' })
  fireEvent.click(within(panel).getByRole('button', { name: 'Редактировать' }))
  return panel
}

it('opens on today in day view and switches to the cached week', async () => {
  renderCalendar()
  const view = screen.getByLabelText<HTMLSelectElement>('Вид календаря')
  expect(view.value).toBe('1')
  await waitForCalendar()
  const schedule = screen.getByRole('region', { name: 'Расписание переговорной' })
  const columns = () => schedule.querySelectorAll('[data-bookable]')
  expect(columns()).toHaveLength(1)
  expect(
    within(screen.getByRole('main')).getByRole('button', {
      name: dayLabel(today, { dateStyle: 'full' }),
    }),
  ).toBeTruthy()
  fireEvent.change(view, { target: { value: '7' } })
  expect(columns()).toHaveLength(7)
  expect(screen.queryByText('Загружаем бронирования…')).toBeNull()
})

it('reuses the panel and cancels unchanged edits on an outside click', async () => {
  const panel = await openEditor()
  expect(screen.getByRole('complementary', { name: 'Редактирование брони' })).toBe(panel)
  outside()
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(screen.queryByRole('button', { name: /Переместить бронь/ })).toBeNull()
})

it('asks before discarding edits and keeps the draft when editing continues', async () => {
  const panel = await openEditor()
  const title = within(panel).getByLabelText('Название встречи')
  fireEvent.change(title, { target: { value: 'Updated meeting' } })
  fireEvent.click(button(/Переместить бронь/))
  fireEvent.click(button(/Сдвинуть окончание/))
  fireEvent.click(title)
  expect(screen.queryByRole('alertdialog')).toBeNull()
  outside()
  const dialog = await screen.findByRole('alertdialog', { name: 'Отменить изменения?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Продолжить редактирование' }))
  expect(within(panel).getByDisplayValue('Updated meeting')).toBe(title)
  expect(screen.queryByRole('button', { name: /Переместить бронь/ })).not.toBeNull()
})

it('does not prompt if a change is undone', async () => {
  const panel = await openEditor()
  const title = within(panel).getByLabelText<HTMLInputElement>('Название встречи')
  const original = title.value
  fireEvent.change(title, { target: { value: 'Changed' } })
  fireEvent.change(title, { target: { value: original } })
  outside()
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(screen.queryByRole('button', { name: /Переместить бронь/ })).toBeNull()
})

it('opens the requested booking after discarding changes to a different booking', async () => {
  const panel = await openEditor()
  fireEvent.change(within(panel).getByLabelText('Название встречи'), { target: { value: 'Черновик' } })
  fireEvent.click(button(/Ретроспектива спринта/))
  const dialog = await screen.findByRole('alertdialog', { name: 'Отменить изменения?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Отменить изменения' }))
  expect(screen.getByRole('heading', { name: 'Ретроспектива спринта' })).toBeTruthy()
})

it('moves desktop keyboard focus into the form and returns it on close', async () => {
  renderCalendar()
  await waitForCalendar()
  const add = button('Новая бронь')
  add.focus()
  fireEvent.click(add)
  const title = screen.getByLabelText('Название встречи')
  expect(document.activeElement).toBe(title)
  fireEvent.keyDown(title, { key: 'Escape' })
  expect(document.activeElement).toBe(add)
})

it('leaves a new booking alone on an outside click', async () => {
  renderCalendar()
  await waitForCalendar()
  fireEvent.click(button('Новая бронь'))
  const title = screen.getByLabelText('Название встречи')
  fireEvent.change(title, { target: { value: 'New event' } })
  outside()
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(screen.getByDisplayValue('New event')).toBe(title)
  expect(button(/Переместить бронь/)).toBeTruthy()
  fireEvent.click(button('Закрыть'))
  const dialog = await screen.findByRole('alertdialog', { name: 'Отменить изменения?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Отменить изменения' }))
  expect(screen.queryByRole('button', { name: /Переместить бронь/ })).toBeNull()
})

it('keeps the same mobile drawer mounted when switching from details to edit', async () => {
  setViewport(true)
  const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.dataset.slot === 'drawer-popup' ? 260 : 0
  })
  const { container } = renderCalendar()
  await waitForCalendar()
  const schedule = screen.getByRole('region', { name: 'Расписание переговорной' })
  const meetings = within(schedule).getAllByRole('button')
  fireEvent.click(meetings.at(-1)!)
  const drawer = await screen.findByRole('dialog', { name: 'Детали брони' })
  expect(container.contains(drawer)).toBe(false)
  expect(schedule.parentElement?.style.getPropertyValue('--bottom-inset')).toBe('260px')
  expect(schedule.parentElement?.hasAttribute('data-viewing-booking')).toBe(true)
  expect(drawer.getAttribute('aria-modal')).not.toBe('true')
  fireEvent.click(within(drawer).getByRole('button', { name: 'Редактировать' }))
  expect(screen.getByRole('dialog', { name: 'Редактирование брони' })).toBe(drawer)
  expect(schedule.parentElement?.hasAttribute('data-viewing-booking')).toBe(false)
  expect(within(drawer).getByLabelText('Название встречи')).toBeTruthy()
  fireEvent.click(within(drawer).getByRole('button', { name: 'Закрыть' }))
  await waitFor(() =>
    expect(schedule.parentElement?.style.getPropertyValue('--bottom-inset')).toBe('0px'),
  )
  height.mockRestore()
})

it('updates the editor time before pointer release and restores it on cancel', async () => {
  const editor = await openEditor()
  const end = within(editor).getByLabelText<HTMLSelectElement>('Время окончания')
  const initialEnd = end.value
  const handle = button(/Сдвинуть окончание/)
  const grid = handle.closest('[data-booking-draft]')!.parentElement!
  const scroll = screen.getByRole('region', { name: 'Расписание переговорной' }).parentElement!
  grid.getBoundingClientRect = () => new DOMRect(0, 0, 400, 540)
  scroll.getBoundingClientRect = grid.getBoundingClientRect
  handle.setPointerCapture = vi.fn()
  const start = { button: 0, isPrimary: true, pointerId: 1, clientX: 100, clientY: 200 }
  const move = { ...start, clientY: 190 }
  fireEvent.pointerDown(handle, start)
  fireEvent.pointerMove(handle, move)
  const previewEnd = end.value
  expect(previewEnd).not.toBe(initialEnd)
  fireEvent.pointerCancel(handle, move)
  expect(end.value).toBe(initialEnd)
  fireEvent.pointerDown(handle, start)
  fireEvent.pointerMove(handle, move)
  fireEvent.pointerUp(handle, move)
  expect(end.value).toBe(previewEnd)
})

it.each(['new', 'existing'])('previews date and time while moving a %s booking', async (kind) => {
  renderCalendar()
  await waitForCalendar()
  fireEvent.change(screen.getByLabelText('Вид календаря'), { target: { value: '7' } })
  if (kind === 'new') {
    fireEvent.click(button('Новая бронь'))
  } else {
    fireEvent.click(screen.getByRole('button', { name: /Итоги недели/ }))
    fireEvent.click(button('Редактировать'))
  }

  const date = screen.getByLabelText<HTMLInputElement>('Дата')
  const start = screen.getByLabelText<HTMLSelectElement>('Время начала')
  const end = screen.getByLabelText<HTMLSelectElement>('Время окончания')
  const values = () => [date.value, start.value, end.value]
  const before = values()
  const body = button(/Переместить бронь/)
  const grid = body.closest('[data-booking-draft]')!.parentElement!
  const scroll = screen.getByRole('region', { name: 'Расписание переговорной' }).parentElement!
  grid.getBoundingClientRect = () => new DOMRect(0, 0, 700, 540)
  scroll.getBoundingClientRect = grid.getBoundingClientRect
  body.setPointerCapture = vi.fn()
  const down = { button: 0, isPrimary: true, pointerId: 1, clientX: 450, clientY: 200 }
  const move = { ...down, clientX: 550, clientY: 230 }

  fireEvent.pointerDown(body, down)
  fireEvent.pointerMove(body, move)
  const shifted = values()
  expect(shifted[0]).toBe('2026-12-19')
  expect(shifted[1]).not.toBe(before[1])
  expect(shifted[2]).not.toBe(before[2])
  expect(button(kind === 'new' ? 'Создать' : 'Сохранить')).toHaveProperty('disabled', true)
  fireEvent.pointerCancel(body, move)
  expect(values()).toEqual(before)

  fireEvent.pointerDown(body, down)
  fireEvent.pointerMove(body, move)
  fireEvent.pointerUp(body, move)
  expect(values()).toEqual(shifted)
})

it('shows loading, retries a failed read, and then reports an empty schedule', async () => {
  renderCalendar(20, true)
  mock.scenarios.failNextRead = true
  expect(screen.getByText('Загружаем бронирования…')).toBeTruthy()
  expect(button('Новая бронь').hasAttribute('disabled')).toBe(true)
  expect(await screen.findByText('Не удалось загрузить расписание.')).toBeTruthy()
  fireEvent.click(button('Попробовать ещё раз'))
  expect(await screen.findByText('Бронирований нет')).toBeTruthy()
  expect(button('Новая бронь').hasAttribute('disabled')).toBe(false)
})

it('disables duplicate submission until the write and schedule refresh finish', async () => {
  renderCalendar(60)
  await waitForCalendar()
  fireEvent.click(button('Новая бронь'))
  const input = screen.getByLabelText<HTMLInputElement>('Название встречи')
  fireEvent.change(input, { target: { value: 'One booking' } })
  fireEvent.click(button('Создать'))
  const status = await screen.findByText('Сохраняем…')
  expect(input.disabled).toBe(true)
  expect(status.closest('button')?.disabled).toBe(true)
  fireEvent.keyDown(input, { key: 'Escape' })
  expect(screen.getByText('Сохраняем…')).toBeTruthy()
  await waitForElementToBeRemoved(status)
  expect(await screen.findByRole('button', { name: /One booking/ })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Переместить бронь/ })).toBeNull()
})

function enterBooking(title: string) {
  fireEvent.click(button('Новая бронь'))
  fireEvent.change(screen.getByLabelText('Название встречи'), { target: { value: title } })
  fireEvent.click(button('Создать'))
}

it('preserves the title after a failed write and allows retry', async () => {
  renderCalendar()
  await waitForCalendar()
  mock.scenarios.failNextWrite = true
  enterBooking('Planning session')
  expect(await screen.findByText(/Не удалось сохранить/)).toBeTruthy()
  expect(screen.getByDisplayValue('Planning session')).toBeTruthy()
  fireEvent.click(button('Создать'))
  expect(await screen.findByRole('button', { name: /Planning session/ })).toBeTruthy()
})

it('shows the competing booking, preserves input, and allows a new slot after 409', async () => {
  renderCalendar()
  await waitForCalendar()
  mock.scenarios.conflictOnce = true
  enterBooking('Planning session')
  expect(await screen.findByText(/Это время только что заняли/)).toBeTruthy()
  expect(await screen.findByRole('button', { name: /Другая встреча/ })).toBeTruthy()
  expect(screen.getByDisplayValue('Planning session')).toBeTruthy()
  expect(button('Создать').hasAttribute('disabled')).toBe(true)
  const start = screen.getByLabelText('Время начала')
  fireEvent.change(start, { target: { value: '13:00' } })
  fireEvent.click(button('Создать'))
  expect(await screen.findByRole('button', { name: /Planning session/ })).toBeTruthy()
})

it('saves an edit and removes the same meeting after confirmation', async () => {
  const editor = await openEditor()
  fireEvent.change(within(editor).getByLabelText('Название встречи'), {
    target: { value: 'Updated wrap-up' },
  })
  fireEvent.click(within(editor).getByRole('button', { name: 'Сохранить' }))
  fireEvent.click(await screen.findByRole('button', { name: /Updated wrap-up/ }))
  const details = screen.getByRole('complementary', { name: 'Детали брони' })
  fireEvent.click(within(details).getByRole('button', { name: /удалить/i }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Удалить бронь?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: /Updated wrap-up/ })).toBeNull())
})

it('starts fetching the next weeks before the user scrolls', async () => {
  const { client } = renderCalendar(100)
  fireEvent.change(screen.getByLabelText('Вид календаря'), { target: { value: '7' } })
  for (const day of ['2026-12-21', '2026-12-28']) {
    await waitFor(() => expect(client.getQueryData(bookingsQuery(day).queryKey)).toBeDefined())
  }
  expect(screen.getByRole('main').querySelectorAll('[data-bookable]')).toHaveLength(7)
})

it('simulates a conflict for consecutive new drafts but lets each retry succeed', async () => {
  renderCalendar(0, true, 'conflict')
  await waitForCalendar()
  for (const [index, start] of ['13:00', '15:00'].entries()) {
    const title = `Встреча ${index + 1}`
    enterBooking(title)
    expect(await screen.findByText(/Это время только что заняли/)).toBeTruthy()
    await waitFor(() =>
      expect(screen.queryAllByRole('button', { name: /Другая встреча/ })).toHaveLength(index + 1),
    )
    expect(screen.getByDisplayValue(title)).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Время начала'), { target: { value: start } })
    fireEvent.click(button('Создать'))
    expect(await screen.findByRole('button', { name: new RegExp(title) })).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('button', { name: /Переместить бронь/ })).toBeNull())
  }
})

it.each([
  [/Переместить бронь/, '15:45', '16:30'],
  [/Сдвинуть начало/, '15:45', '17:15'],
] as const)('keeps the conflicting draft on the grid after dropping %s', async (part, start, end) => {
  const editor = await openEditor()
  const handle = button(part)
  const card = handle.closest('[data-booking-draft]')!
  const grid = card.parentElement!
  const scroll = screen.getByRole('region', { name: 'Расписание переговорной' }).parentElement!
  grid.getBoundingClientRect = () => new DOMRect(0, 0, 400, 540)
  scroll.getBoundingClientRect = grid.getBoundingClientRect
  handle.setPointerCapture = vi.fn()
  const pointer = { button: 0, isPrimary: true, pointerId: 1, clientX: 100, clientY: 200 }
  fireEvent.pointerDown(handle, pointer)
  fireEvent.pointerMove(handle, { ...pointer, clientY: 155 })
  fireEvent.pointerUp(handle, { ...pointer, clientY: 155 })

  expect(card.getAttribute('data-conflict')).toBe('true')
  expect(within(editor).getByLabelText<HTMLSelectElement>('Время начала').value).toBe(start)
  expect(within(editor).getByLabelText<HTMLSelectElement>('Время окончания').value).toBe(end)
  expect(within(editor).getByRole('alert').textContent).toContain('Это время уже занято')
  expect(within(editor).getByRole('button', { name: 'Сохранить' }).hasAttribute('disabled')).toBe(true)
})

it('suggests the unused color and saves a manual choice on create and edit', async () => {
  renderCalendar()
  await waitForCalendar()
  fireEvent.click(button('Новая бронь'))
  const color = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name })
  expect(color('Жёлтый').checked).toBe(true)
  fireEvent.click(color('Зелёный'))
  expect(document.querySelector('[data-booking-draft]')?.getAttribute('data-color')).toBe('green')
  fireEvent.change(screen.getByLabelText('Время начала'), { target: { value: '11:25' } })
  fireEvent.change(screen.getByLabelText('Название встречи'), { target: { value: 'Цветная встреча' } })
  fireEvent.click(button('Создать'))

  const meeting = await screen.findByRole('button', { name: /Цветная встреча/ })
  expect(meeting.getAttribute('data-color')).toBe('green')
  await waitFor(() => expect(screen.queryByRole('button', { name: /Переместить бронь/ })).toBeNull())
  fireEvent.click(meeting)
  fireEvent.click(button('Редактировать'))
  expect(color('Зелёный').checked).toBe(true)
  fireEvent.click(color('Сиреневый'))
  fireEvent.click(button('Сохранить'))
  await waitFor(() =>
    expect(button(/Цветная встреча/).getAttribute('data-color')).toBe('purple'),
  )
})

it('continues to the requested period after the user discards a new draft', async () => {
  renderCalendar()
  await waitForCalendar()
  fireEvent.click(button('Новая бронь'))
  fireEvent.change(screen.getByLabelText('Название встречи'), { target: { value: 'Черновик' } })
  fireEvent.click(button('Следующий период'))
  const dialog = await screen.findByRole('alertdialog', { name: 'Отменить изменения?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Отменить изменения' }))
  expect(
    within(screen.getByRole('main')).getByRole('button', {
      name: dayLabel('2026-12-19', { dateStyle: 'full' }),
    }),
  ).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Переместить бронь/ })).toBeNull()
})

it('keeps edits if navigation is cancelled, then opens the selected date after discard', async () => {
  const editor = await openEditor()
  const title = within(editor).getByLabelText<HTMLInputElement>('Название встречи')
  fireEvent.change(title, { target: { value: 'Несохранённое название' } })
  const target = dayLabel('2026-12-21', { dateStyle: 'full' })
  const sidebar = within(screen.getByRole('navigation', { name: 'Боковой календарь' }))
  fireEvent.click(sidebar.getByRole('button', { name: target }))
  let dialog = await screen.findByRole('alertdialog', { name: 'Отменить изменения?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Продолжить редактирование' }))
  expect(title.value).toBe('Несохранённое название')
  expect(within(screen.getByRole('main')).queryByRole('button', { name: target })).toBeNull()
  fireEvent.click(sidebar.getByRole('button', { name: target }))
  dialog = await screen.findByRole('alertdialog', { name: 'Отменить изменения?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Отменить изменения' }))
  expect(within(screen.getByRole('main')).getByRole('button', { name: target })).toBeTruthy()
})
