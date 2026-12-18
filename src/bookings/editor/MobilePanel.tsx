import { useCallback, type ReactNode } from 'react'
import { Drawer, DrawerPopup, DrawerTitle } from '@/components/ui/drawer'
import styles from './MobilePanel.module.css'

type Props = {
  open: boolean
  variant: 'menu' | 'bottom'
  modal?: boolean
  title: string
  onClose: () => void
  onHeightChange?: (height: number) => void
  children: ReactNode
}

export default function MobilePanel({
  open,
  variant,
  modal = true,
  title,
  onClose,
  onHeightChange,
  children,
}: Props) {
  const menu = variant === 'menu'
  const measureSheet = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element || !onHeightChange) return
      const measure = () => onHeightChange(element.offsetHeight)
      measure()
      const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure)
      observer?.observe(element)
      return () => {
        observer?.disconnect()
        onHeightChange(0)
      }
    },
    [onHeightChange],
  )
  return (
    <Drawer
      open={open}
      modal={modal}
      disablePointerDismissal={!modal}
      position={menu ? 'left' : 'bottom'}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DrawerPopup
        ref={menu ? undefined : measureSheet}
        portalProps={{
          className: `${styles.portal} ${menu ? '' : styles.bottom} ${modal ? '' : styles.nonModal}`,
        }}
        variant={menu ? 'straight' : 'default'}
        showBar={!menu}
        initialFocus={modal ? undefined : false}
        className={menu ? 'max-w-[280px]' : styles.sheet}
      >
        <DrawerTitle className="sr-only">{title}</DrawerTitle>
        {children}
      </DrawerPopup>
    </Drawer>
  )
}
