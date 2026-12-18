import styles from './Confirmation.module.css'
import { useLastDefined } from './useLastDefined'
import {
  AlertDialog,
  AlertDialogPopup,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

type Props = {
  action?: 'delete' | 'discard'
  pending: boolean
  failed: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function Confirmation({ action, pending, failed, onConfirm, onCancel }: Props) {
  const deleting = useLastDefined(action) === 'delete'
  return (
    <AlertDialog
      open={!!action}
      onOpenChange={(open) => {
        if (!open && !pending) onCancel()
      }}
    >
      <AlertDialogPopup
        bottomStickOnMobile={false}
        portalProps={{ className: styles.portal }}
        className="max-w-sm p-5"
      >
        <AlertDialogTitle>{deleting ? 'Удалить бронь?' : 'Отменить изменения?'}</AlertDialogTitle>
        <AlertDialogDescription className="mt-2">
          {deleting
            ? 'Переговорная освободится на это время.'
            : 'Несохранённые изменения будут потеряны.'}
        </AlertDialogDescription>
        {failed && (
          <p role="alert" className="mt-2 text-destructive-foreground">
            Не удалось удалить бронь. Попробуйте ещё раз.
          </p>
        )}
        <footer className={styles.actions}>
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            {deleting ? 'Отмена' : 'Продолжить редактирование'}
          </Button>
          <Button variant="destructive" loading={pending} onClick={onConfirm}>
            {deleting ? 'Удалить' : 'Отменить изменения'}
          </Button>
        </footer>
      </AlertDialogPopup>
    </AlertDialog>
  )
}
