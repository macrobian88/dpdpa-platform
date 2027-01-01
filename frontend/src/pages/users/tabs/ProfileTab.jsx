import { useState } from 'react';
import toast from 'react-hot-toast';
import { updateUser, deactivateUser } from '../../../api/users.js';
import Button from '../../../components/Button.jsx';
import ConfirmModal from '../../../components/ConfirmModal.jsx';

const STATUS_COLORS = {
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-red-100 text-red-700',
  invited: 'bg-amber-100 text-amber-700',
};

/**
 * Profile edit tab for user detail page.
 * @param {{ user: object, onUpdate: () => void }} props
 */
export default function ProfileTab({ user, onUpdate }) {
  const [form, setForm] = useState({
    name: user.name || '',
    email: user.email || '',
    phone: user.phone || '',
  });
  const [saving, setSaving] = useState(false);
  const [showDeactivate, setShowDeactivate] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const updateField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUser(user.id, {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || null,
      });
      toast.success('User updated');
      onUpdate();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    setDeactivating(true);
    try {
      await deactivateUser(user.id);
      toast.success('User deactivated');
      setShowDeactivate(false);
      onUpdate();
    } catch {
      toast.error('Failed to deactivate user');
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSave} className="max-w-lg space-y-4 rounded-lg border border-gray-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[user.status] || 'bg-gray-100 text-gray-600'}`}>
            {user.status}
          </span>
          {user.is_platform_admin && (
            <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-700">Platform Admin</span>
          )}
        </div>

        <div>
          <label htmlFor="edit-name" className="block text-sm font-medium text-gray-700">Name</label>
          <input
            id="edit-name"
            type="text"
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>
        <div>
          <label htmlFor="edit-email" className="block text-sm font-medium text-gray-700">Email</label>
          <input
            id="edit-email"
            type="email"
            value={form.email}
            onChange={(e) => updateField('email', e.target.value)}
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>
        <div>
          <label htmlFor="edit-phone" className="block text-sm font-medium text-gray-700">Phone</label>
          <input
            id="edit-phone"
            type="tel"
            value={form.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>

        <div className="flex items-center justify-between border-t border-gray-200 pt-4">
          {user.status === 'active' && (
            <Button variant="danger" size="sm" type="button" onClick={() => setShowDeactivate(true)}>
              Deactivate User
            </Button>
          )}
          <div className="ml-auto">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </form>

      <ConfirmModal
        open={showDeactivate}
        title="Deactivate User"
        message={`Are you sure you want to deactivate ${user.name || user.email}? They will lose access immediately and all active sessions will be terminated.`}
        confirmLabel="Deactivate"
        variant="danger"
        loading={deactivating}
        onConfirm={handleDeactivate}
        onCancel={() => setShowDeactivate(false)}
      />
    </>
  );
}
