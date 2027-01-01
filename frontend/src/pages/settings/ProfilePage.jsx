import { useState, useEffect, useCallback } from 'react';
import { Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { getProfile, updateProfile } from '../../api/me.js';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../../components/Button.jsx';
import ActiveSessions from '../../components/ActiveSessions.jsx';

const ROLE_LABELS = {
  org_admin: 'Org Admin',
  assessment_executive: 'Assessment Executive',
  org_executive_rw: 'Org Executive (RW)',
  org_executive_ro: 'Org Executive (RO)',
};

const NOTIFICATION_TYPES = [
  { key: 'audit_assigned', label: 'Audit assigned to you' },
  { key: 'query_received', label: 'New query received' },
  { key: 'sla_warning', label: 'SLA deadline approaching' },
  { key: 'sla_breach', label: 'SLA breach' },
  { key: 'report_ready', label: 'Report generation complete' },
  { key: 'session_alert', label: 'New login from unknown device' },
];

/**
 * User profile page at /settings/profile.
 * Editable: name, phone. Read-only: email, role, orgs.
 * Notification preferences and active sessions.
 * @returns {JSX.Element}
 */
export default function ProfilePage() {
  const { user: authUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState(() => {
    const stored = localStorage.getItem('notification_prefs');
    if (stored) {
      try { return JSON.parse(stored); } catch { /* ignore */ }
    }
    return Object.fromEntries(NOTIFICATION_TYPES.map((t) => [t.key, true]));
  });

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getProfile();
      setProfile(data.data);
      setForm({ name: data.data.name || '', phone: data.data.phone || '' });
    } catch {
      toast.error('Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setDirty(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {};
      if (form.name.trim() !== (profile?.name || '')) payload.name = form.name.trim();
      if (form.phone.trim() !== (profile?.phone || '')) payload.phone = form.phone.trim() || null;
      if (!Object.keys(payload).length) {
        setDirty(false);
        return;
      }
      await updateProfile(payload);
      toast.success('Profile updated');
      setDirty(false);
      fetchProfile();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const toggleNotif = (key) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem('notification_prefs', JSON.stringify(next));
      return next;
    });
  };

  if (loading) {
    return <div className="py-8 text-center text-gray-400">Loading profile...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
        <p className="mt-1 text-sm text-gray-500">Manage your account details, preferences, and sessions</p>
      </div>

      {/* Editable profile fields */}
      <form onSubmit={handleSave} className="rounded-lg border border-gray-200 bg-white p-6">
        <h3 className="text-base font-semibold text-gray-900">Account Info</h3>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-gray-700">Name</label>
            <input
              id="prof-name"
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-sm font-medium text-gray-700">Phone</label>
            <input
              id="prof-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+91..."
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500">Email</label>
            <p className="mt-1 text-sm text-gray-900">{profile?.email || '—'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-500">Role</label>
            <p className="mt-1 text-sm text-gray-900">
              {profile?.isPlatformAdmin ? 'Platform Admin' : '—'}
            </p>
          </div>
        </div>
        {dirty && (
          <div className="mt-4 flex justify-end">
            <Button type="submit" size="sm" disabled={saving}>
              <Save size={14} className="mr-1" />
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        )}
      </form>

      {/* Org assignments (read-only) */}
      {profile?.memberships?.length > 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="text-base font-semibold text-gray-900">Organization Assignments</h3>
          <div className="mt-4 overflow-hidden rounded-lg border border-gray-100">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-500">
                  <th className="px-4 py-2">Organization ID</th>
                  <th className="px-4 py-2">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {profile.memberships.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2 font-mono text-gray-600">{m.orgId}</td>
                    <td className="px-4 py-2 text-gray-900">{ROLE_LABELS[m.role] || m.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Notification preferences */}
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h3 className="text-base font-semibold text-gray-900">Notification Preferences</h3>
        <p className="mt-1 text-xs text-gray-500">Controls which email notifications you receive</p>
        <div className="mt-4 overflow-hidden rounded-lg border border-gray-100">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-500">
                <th className="px-4 py-2">Notification</th>
                <th className="px-4 py-2 text-center">Email</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {NOTIFICATION_TYPES.map((t) => (
                <tr key={t.key} className="hover:bg-gray-50">
                  <td className="px-4 py-2.5 text-gray-900">{t.label}</td>
                  <td className="px-4 py-2.5 text-center">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={notifPrefs[t.key]}
                      onClick={() => toggleNotif(t.key)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        notifPrefs[t.key] ? 'bg-primary-600' : 'bg-gray-200'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                          notifPrefs[t.key] ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active sessions */}
      <ActiveSessions />
    </div>
  );
}
