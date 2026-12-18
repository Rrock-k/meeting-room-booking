import { useId } from 'react'
import { Check } from 'lucide-react'
import { bookingColorOptions, bookingColors, type BookingColor } from '@/domain/bookingColor'
import palette from '../BookingPalette.module.css'
import styles from './BookingColorPicker.module.css'

type Props = {
  value: BookingColor
  disabled: boolean
  onChange: (color: BookingColor) => void
}

export function BookingColorPicker({ value, disabled, onChange }: Props) {
  const name = useId()

  return (
    <fieldset className={styles.picker} disabled={disabled}>
      <legend>Цвет брони</legend>
      <div className={styles.options}>
        {bookingColorOptions.map((color) => (
          <label className={styles.option} key={color} title={bookingColors[color]}>
            <input
              type="radio"
              name={name}
              value={color}
              checked={value === color}
              aria-label={bookingColors[color]}
              onChange={() => onChange(color)}
            />
            <span className={`${styles.swatch} ${palette.palette}`} data-color={color}>
              <Check aria-hidden size={13} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
