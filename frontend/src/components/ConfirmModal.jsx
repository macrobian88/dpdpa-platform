import Button from './Button.jsx';

/**
 * Reusable confirmation modal with title, message, and confirm/cancel actions.
 * @param {{ open: boolean, title: string, message: string, confirmLabel?: string, variant?: 'danger'|'primary', loading?: boolean, onConfirm: () => void, onCancel: () => void }} props
 */
export default function ConfirmModal({ open, title, message, confirmLabel = 'Confirm', variant = 'danger', loading = false, onConfirm, onCancel }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <p className="mt-2 text-sm text-gray-600">{message}</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button variant={variant} onClick={onConfirm} disabled={loading}>
            {loading ? 'Processing...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
