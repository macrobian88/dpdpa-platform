import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { inviteUser, listOrganizations } from '../../api/users.js';
import Button from '../../components/Button.jsx';

const ROLE_OPTIONS = [
  { value: 'org_admin', label: 'Org Admin' },
  { value: 'assessment_executive', label: 'Assessment Executive' },
  { value: 'org_executive_rw', label: 'Org Executive (RW)' },
  { value: 'org_executive_ro', label: 'Org Executive (RO)' },
];

/**
 * Platform admin page to invite a new user.
 * @returns {JSX.Element}
 */
export default function InviteUserPage() {
  const navigate = useNavigate();
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    isPlatformAdmin: false,
  });
  const [memberships, setMemberships] = useState([]);

  useEffect(() => {
    listOrganizations()
      .then(({ data }) => setOrgs(data.data || []))
      .catch(() => {});
  }, []);

  const updateField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const addMembership = () => {
    setMemberships((prev) => [...prev, { orgId: '', role: 'org_executive_ro' }]);
  };

  const updateMembership = (idx, field, value) => {
    setMemberships((prev) => prev.map((m, i) => i === idx ? { ...m, [field]: value } : m));
  };

  const removeMembership = (idx) => {
    setMemberships((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = useCallback(async (e) => {
    e.preventDefault();
    if (!form.email.trim()) return;

    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        isPlatformAdmin: form.isPlatformAdmin,
        memberships: memberships.filter((m) => m.orgId),
      };
      await inviteUser(payload);
      toast.success('User invited successfully');
      navigate('/users');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to invite user');
    } finally {
      setLoading(false);
    }
  }, [form, memberships, navigate]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Invite User</h1>
        <p className="mt-1 text-sm text-gray-500">Send an invitation to a new platform user</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-lg border border-gray-200 bg-white p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">Name</label>
            <input
              id="name"
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email *</label>
            <input
              id="email"
              type="email"
              required
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700">Phone</label>
            <input
              id="phone"
              type="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+91..."
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.isPlatformAdmin}
                onChange={(e) => updateField('isPlatformAdmin', e.target.checked)}
                className="rounded border-gray-300"
              />
              Platform Admin
            </label>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-700">Organization Assignments</h3>
            <button type="button" onClick={addMembership} className="inline-flex items-center text-sm text-primary-600 hover:underline">
              <Plus size={14} className="mr-1" /> Add
            </button>
          </div>
          {memberships.length === 0 && (
            <p className="mt-2 text-sm text-gray-400">No organizations assigned yet</p>
          )}
          <div className="mt-2 space-y-2">
            {memberships.map((m, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  value={m.orgId}
                  onChange={(e) => updateMembership(idx, 'orgId', e.target.value)}
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="">Select organization...</option>
                  {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
                <select
                  value={m.role}
                  onChange={(e) => updateMembership(idx, 'role', e.target.value)}
                  className="w-48 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <button type="button" onClick={() => removeMembership(idx)} className="text-gray-400 hover:text-red-600">
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 pt-4">
          <Button variant="secondary" type="button" onClick={() => navigate('/users')}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !form.email.trim()}>
            {loading ? 'Inviting...' : 'Send Invitation'}
          </Button>
        </div>
      </form>
    </div>
  );
}
