import Modal from './Modal.jsx';
import Button from './Button.jsx';

/**
 * Confirmation dialog for destructive or important actions.
 * @param {{ open: boolean, onClose: () => void, onConfirm: () => void, title?: string, message?: string, confirmLabel?: string, variant?: 'primary'|'danger' }} props
 */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Confirm',
  variant = 'danger',
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-gray-600">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant={variant} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}
