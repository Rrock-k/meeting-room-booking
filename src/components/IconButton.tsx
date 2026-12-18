import styles from './IconButton.module.css'
import type { ComponentProps } from 'react'
export function IconButton(props: ComponentProps<'button'>) {
  return <button type="button" data-icon-button="" className={styles.icon} {...props} />
}
