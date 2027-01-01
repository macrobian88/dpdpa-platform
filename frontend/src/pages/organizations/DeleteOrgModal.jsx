import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { deleteOrg } from '../../api/organizations.js';
import toast from 'react-hot-toast';

/**
 * Modal for deleting an organization with name-typing confirmation.
 * @param {{ open: boolean, org: object, onClose: () => void, onDone: () => void }} props
 */
export default function DeleteOrgModal({ open, org, onClose, onDone }) {
  const [confirmName, setConfirmName] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open || !org) return null;

  const nameMatches = confirmName.trim() === org.name;

  const handleDelete = async () => {
    if (!nameMatches) return;

    setLoading(true);
    try {
      await deleteOrg(org.id);
      toast.success(`${org.name} has been deleted`);
      setConfirmName('');
      onDone();
    } catch (err) {
      const errData = err.response?.data;
      if (errData?.code === 'ORG_HAS_ACTIVE_AUDITS') {
        toast.error('Complete or close active audits before deleting.');
      } else {
        toast.error(errData?.error || 'Failed to delete organization');
      }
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
              <Trash2 size={20} className="text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">Delete Organization</h3>
          </div>

          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3">
            <p className="text-sm font-medium text-red-800">This action cannot be undone.</p>
            <ul className="mt-1.5 space-y-1 text-sm text-red-700">
              <li>All users will lose access to this organization</li>
              <li>User memberships will be removed</li>
              {(org.subOrgCount ?? 0) > 0 && (
                <li>{org.subOrgCount} sub-organization{org.subOrgCount > 1 ? 's' : ''} will also be deleted</li>
              )}
              <li>Data will be retained for compliance purposes</li>
            </ul>
          </div>

          <div className="mt-4">
            <label htmlFor="confirm-org-name" className="block text-sm text-gray-700">
              Type <strong className="font-semibold text-gray-900">{org.name}</strong> to confirm:
            </label>
            <input
              id="confirm-org-name"
              type="text"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              placeholder={org.name}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
              autoComplete="off"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={() => { setConfirmName(''); onClose(); }} disabled={loading}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete} disabled={loading || !nameMatches}>
            {loading ? 'Deleting...' : 'Delete Organization'}
          </Button>
        </div>
      </div>
    </div>
  );
}
