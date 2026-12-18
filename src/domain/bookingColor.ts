export const bookingColors = {
  blue: 'Голубой',
  green: 'Зелёный',
  orange: 'Оранжевый',
  purple: 'Сиреневый',
  pink: 'Розовый',
  yellow: 'Жёлтый',
} as const

export type BookingColor = keyof typeof bookingColors
export const defaultBookingColor: BookingColor = 'blue'
export const bookingColorOptions = Object.keys(bookingColors) as BookingColor[]

export function isBookingColor(value: unknown): value is BookingColor {
  return typeof value === 'string' && Object.hasOwn(bookingColors, value)
}

export function pickBookingColor(
  date: string,
  bookings: readonly { date: string; color?: BookingColor }[],
  random: number,
): BookingColor {
  const counts = new Map<BookingColor, number>()
  for (const booking of bookings) {
    if (booking.date !== date) continue
    const color = booking.color ?? defaultBookingColor
    counts.set(color, (counts.get(color) ?? 0) + 1)
  }
  const leastUsed = Math.min(...bookingColorOptions.map((color) => counts.get(color) ?? 0))
  const choices = bookingColorOptions.filter((color) => (counts.get(color) ?? 0) === leastUsed)
  return choices[Math.floor(random * choices.length)]!
}
