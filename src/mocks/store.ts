import type { Booking, BookingDraft } from '../domain/booking'

export class BookingStore {
  private readonly records = new Map<string, Booking>()

  reset(bookings: readonly Booking[] = []) {
    this.records.clear()
    for (const booking of bookings) this.records.set(booking.id, { ...booking })
  }

  get(id: string) {
    return this.records.get(id)
  }

  list(from: string, to = from) {
    return [...this.records.values()]
      .filter(({ date }) => date >= from && date <= to)
      .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  }

  save(draft: BookingDraft, id: string = crypto.randomUUID()) {
    const booking = { ...this.records.get(id), ...draft, id }
    this.records.set(id, booking)
    return booking
  }

  delete(id: string) {
    this.records.delete(id)
  }
}
