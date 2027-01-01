import { useState } from 'react';
import toast from 'react-hot-toast';
import { updateOrgUserRole } from '../../api/orgUsers.js';
import Button from '../../components/Button.jsx';

const ROLE_OPTIONS = [
  { value: 'org_executive_rw', label: 'Org Executive (Read/Write)' },
  { value: 'org_executive_ro', label: 'Org Executive (Read Only)' },
];

/**
 * Modal to edit a user's role within an organization.
 * @param {{ orgId: string, user: { userId: string, name: string, email: string, role: string }, onClose: () => void, onSuccess: () => void }} props
 */
export default function EditOrgUserModal({ orgId, user, onClose, onSuccess }) {
  const [role, setRole] = useState(user.role);
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (role === user.role) {
      onClose();
      return;
    }

    setLoading(true);
    try {
      await updateOrgUserRole(orgId, user.userId, { role });
      toast.success('Role updated');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update role');
    } finally {
      setLoading(false);
    }
  };

  const isEditable = ROLE_OPTIONS.some((o) => o.value === user.role);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">Edit User Role</h3>
          <p className="mt-1 text-sm text-gray-500">{user.name || user.email}</p>

          {!isEditable ? (
            <p className="mt-4 text-sm text-amber-600">
              This user's role ({user.role}) cannot be changed from this view.
            </p>
          ) : (
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          {isEditable && (
            <Button onClick={handleSave} disabled={loading || role === user.role}>
              {loading ? 'Saving...' : 'Save'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
