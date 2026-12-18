import styles from './TestModes.module.css'

import type { TestMode } from './mode'

export type TestModesProps = {
  mode: TestMode
  onChange: (mode: TestMode) => void
}

export function TestModes({ mode, onChange }: TestModesProps) {
  const testing = mode !== 'normal'

  return (
    <fieldset className={styles.modes}>
      <legend>Режим</legend>
      <div className={styles.segments} data-test={testing}>
        <label>
          <input
            type="radio"
            name="calendar-mode"
            checked={!testing}
            onChange={() => onChange('normal')}
          />
          <span>Обычный</span>
        </label>
        <label>
          <input
            type="radio"
            name="calendar-mode"
            checked={testing}
            onChange={() => onChange('test')}
          />
          <span>Тест</span>
        </label>
      </div>
      <div
        className={styles.reveal}
        data-expanded={testing}
        aria-hidden={!testing}
        inert={!testing}
      >
        <div className={styles.revealContent}>
          <label className={styles.scenario}>
            <input
              type="checkbox"
              checked={mode === 'conflict'}
              onChange={(event) => onChange(event.target.checked ? 'conflict' : 'test')}
            />
            Симулировать конфликт
          </label>
          <p>Первая попытка каждой новой брони вернёт конфликт.</p>
        </div>
      </div>
    </fieldset>
  )
}
