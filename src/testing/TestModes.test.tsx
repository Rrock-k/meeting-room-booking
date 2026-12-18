// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TestModes } from './TestModes'

afterEach(cleanup)

it('shows the simulation switch only in test mode and lets the user turn it off', () => {
  const onChange = vi.fn()
  const { rerender } = render(<TestModes mode="normal" onChange={onChange} />)
  expect(screen.queryByRole('checkbox')).toBeNull()
  fireEvent.click(screen.getByRole('radio', { name: 'Тест' }))
  expect(onChange).toHaveBeenLastCalledWith('test')

  rerender(<TestModes mode="test" onChange={onChange} />)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Симулировать конфликт' }))
  expect(onChange).toHaveBeenLastCalledWith('conflict')

  rerender(<TestModes mode="conflict" onChange={onChange} />)
  fireEvent.click(screen.getByRole('checkbox', { name: 'Симулировать конфликт' }))
  expect(onChange).toHaveBeenLastCalledWith('test')
  fireEvent.click(screen.getByRole('radio', { name: 'Обычный' }))
  expect(onChange).toHaveBeenLastCalledWith('normal')
})
