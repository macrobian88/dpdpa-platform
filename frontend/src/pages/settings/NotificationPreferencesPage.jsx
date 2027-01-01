import { useState, useEffect } from 'react';
import { Bell, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { getNotificationPreferences, updateNotificationPreferences } from '../../api/notifications.js';
import Button from '../../components/Button.jsx';

const TYPE_LABELS = {
  query_raised: 'Query Raised',
  query_response: 'Query Response',
  query_escalated: 'Query Escalated',
  query_closed: 'Query Closed',
  audit_status_changed: 'Audit Status Changed',
  audit_created: 'Audit Created',
  sdf_changed: 'SDF Changed',
  user_invited: 'User Invited',
  response_rejected: 'Response Rejected',
  signoff_requested: 'Sign-Off Requested',
  recurring_audit_created: 'Recurring Audit Created',
  org_suspended: 'Organization Suspended',
  org_reactivated: 'Organization Reactivated',
};

const FREQUENCY_OPTIONS = [
  { value: 'immediate', label: 'Immediate' },
  { value: 'daily_digest', label: 'Daily Digest' },
  { value: 'weekly_digest', label: 'Weekly Digest' },
];

/**
 * Notification preferences page — configure email settings per notification type.
 * @returns {JSX.Element}
 */
export default function NotificationPreferencesPage() {
  const [prefs, setPrefs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await getNotificationPreferences();
        setPrefs(data.data || []);
      } catch {
        toast.error('Failed to load preferences');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const updatePref = (notificationType, field, value) => {
    setPrefs((prev) =>
      prev.map((p) =>
        p.notificationType === notificationType ? { ...p, [field]: value } : p
      )
    );
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateNotificationPreferences(
        prefs.map((p) => ({
          notificationType: p.notificationType,
          emailEnabled: p.emailEnabled,
          emailFrequency: p.emailFrequency,
        }))
      );
      toast.success('Preferences saved');
      setDirty(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-12 text-center text-gray-400">Loading preferences...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notification Preferences</h1>
          <p className="mt-1 text-sm text-gray-500">Configure how and when you receive email notifications</p>
        </div>
        <Button variant="primary" onClick={handleSave} disabled={saving || !dirty}>
          <Save size={16} className="mr-1" /> {saving ? 'Saving...' : 'Save Preferences'}
        </Button>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Notification Type</th>
              <th className="px-4 py-3 text-center text-xs font-medium uppercase text-gray-500">Email</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Frequency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {prefs.map((p) => (
              <tr key={p.notificationType} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Bell size={14} className="text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">
                      {TYPE_LABELS[p.notificationType] || p.notificationType}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input
                      type="checkbox"
                      checked={p.emailEnabled}
                      onChange={(e) => updatePref(p.notificationType, 'emailEnabled', e.target.checked)}
                      className="peer sr-only"
                    />
                    <div className="peer h-5 w-9 rounded-full bg-gray-200 after:absolute after:left-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:bg-primary-500 peer-checked:after:translate-x-full" />
                  </label>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={p.emailFrequency}
                    onChange={(e) => updatePref(p.notificationType, 'emailFrequency', e.target.value)}
                    disabled={!p.emailEnabled}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    {FREQUENCY_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>{f.label}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
        <p>Daily digest is sent at 8:00 AM. Weekly digest is sent every Monday at 8:00 AM.</p>
      </div>
    </div>
  );
}
