import type { BookingColor } from '../domain/bookingColor'
import { localDay, shiftDay } from '../bookings/dates'

type Event = [start: string, end: string, title: string, color: BookingColor]
const schedules: Event[][] = [
  [
    ['09:30', '10:30', 'Планирование недели', 'blue'],
    ['11:30', '12:00', 'Встреча команды', 'green'],
    ['13:00', '14:30', 'Обсуждение дорожной карты', 'purple'],
    ['16:00', '16:45', 'Передача макетов', 'orange'],
  ],
  [
    ['09:00', '09:30', 'Короткая встреча команды', 'green'],
    ['10:00', '11:00', 'Интервью с пользователем', 'orange'],
    ['12:30', '13:30', 'Встреча разработчиков', 'blue'],
    ['15:00', '16:30', 'Обсуждение бренда', 'pink'],
  ],
  [
    ['09:30', '10:15', 'Встреча продуктовой команды', 'blue'],
    ['11:45', '13:00', 'Разбор дизайна', 'purple'],
    ['14:00', '14:30', 'Обсуждение найма', 'green'],
    ['14:30', '15:30', 'Собеседование', 'orange'],
    ['16:30', '17:30', 'Демонстрация спринта', 'blue'],
  ],
  [
    ['10:00', '11:00', 'Обсуждение исследований', 'pink'],
    ['12:00', '12:30', 'Рабочая встреча', 'green'],
    ['13:30', '15:00', 'Дизайн-система', 'blue'],
    ['16:00', '17:00', 'Звонок с партнёром', 'yellow'],
  ],
  [
    ['09:00', '09:30', 'Утренняя встреча команды', 'green'],
    ['10:00', '11:00', 'Обсуждение дизайна', 'blue'],
    ['12:00', '13:00', 'Демонстрация продукта', 'purple'],
    ['14:30', '16:00', 'Ретроспектива спринта', 'orange'],
    ['16:30', '17:15', 'Итоги недели', 'pink'],
  ],
  [['11:30', '13:00', 'Встреча сообщества', 'yellow']],
  [['14:00', '15:00', 'Экскурсия по студии', 'green']],
]

function events(date: string, slots: Event[]) {
  return slots.map(([start, end, title, color]) => ({
    id: date + '-' + start, date, start, end, title, color,
  }))
}

export function seedBookings(today: string) {
  return Array.from({ length: 29 }, (_, i) => {
    const date = shiftDay(today, i - 14)
    const day = (localDay(date).getDay() + 6) % 7
    return events(date, schedules[day]!)
  }).flat()
}
