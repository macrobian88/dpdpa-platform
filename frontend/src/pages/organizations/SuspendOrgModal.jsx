import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { suspendOrg } from '../../api/organizations.js';
import toast from 'react-hot-toast';

/**
 * Modal for suspending an organization with cascade warning.
 * @param {{ open: boolean, org: object, onClose: () => void, onDone: () => void }} props
 */
export default function SuspendOrgModal({ open, org, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open || !org) return null;

  const handleSubmit = async () => {
    if (!reason.trim()) {
      toast.error('Suspension reason is required');
      return;
    }

    setLoading(true);
    try {
      await suspendOrg(org.id, { reason: reason.trim() });
      toast.success(`${org.name} has been suspended`);
      setReason('');
      onDone();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to suspend organization');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl">
        <div className="px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
              <AlertTriangle size={20} className="text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">Suspend Organization</h3>
          </div>

          <p className="mt-3 text-sm text-gray-600">
            Suspending <strong>{org.name}</strong> will immediately restrict all member access.
          </p>

          {/* Cascade effects */}
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
            <p className="text-sm font-medium text-amber-800">This action will also:</p>
            <ul className="mt-1.5 space-y-1 text-sm text-amber-700">
              {(org.subOrgCount ?? 0) > 0 && (
                <li>Cascade suspension to {org.subOrgCount} sub-organization{org.subOrgCount > 1 ? 's' : ''}</li>
              )}
              <li>Block all {org.userCount ?? 0} user{(org.userCount ?? 0) !== 1 ? 's' : ''} from org-level operations</li>
              <li>Pause active audits (when audit module is live)</li>
              <li>Freeze open data principal queries</li>
            </ul>
          </div>

          {/* Reason */}
          <div className="mt-4">
            <label htmlFor="suspend-reason" className="block text-sm font-medium text-gray-700">
              Reason for suspension <span className="text-red-500">*</span>
            </label>
            <textarea
              id="suspend-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe why this organization is being suspended..."
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
              maxLength={1000}
            />
            <p className="mt-1 text-xs text-gray-400">{reason.length}/1000</p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleSubmit} disabled={loading || !reason.trim()}>
            {loading ? 'Suspending...' : 'Suspend Organization'}
          </Button>
        </div>
      </div>
    </div>
  );
}
