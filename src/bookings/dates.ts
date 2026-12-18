export const localDay = (date: string) => new Date(`${date}T12:00`)

export function dateKey(day: Date) {
  const month = String(day.getMonth() + 1).padStart(2, '0')
  return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, '0')}`
}

export function shiftDay(date: string, offset: number) {
  const day = localDay(date)
  day.setDate(day.getDate() + offset)
  return dateKey(day)
}

export function consecutiveDays(start: string, count: number) {
  return Array.from({ length: count }, (_, index) => shiftDay(start, index))
}

export function startOfWeek(date: string) {
  const weekday = (localDay(date).getDay() + 6) % 7
  return shiftDay(date, -weekday)
}

export function weekRange(date: string) {
  const from = startOfWeek(date)
  return { from, to: shiftDay(from, 6) }
}

export function visibleDays(date: string, count: number) {
  return consecutiveDays(count === 7 ? startOfWeek(date) : date, count)
}

export function dayLabel(date: string, options: Intl.DateTimeFormatOptions) {
  return localDay(date).toLocaleDateString('ru-RU', options)
}
