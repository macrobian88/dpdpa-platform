import { useState, useEffect, useCallback } from 'react';
import { Settings, Save, Loader2, Edit2, X, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { listPlatformSettings, updatePlatformSettings } from '../../api/settings.js';
import Button from '../../components/Button.jsx';

const SETTING_META = {
  session_timeout_minutes: { label: 'Session Timeout', unit: 'minutes', type: 'number', min: 5, max: 1440 },
  otp_expiry_minutes: { label: 'OTP Expiry', unit: 'minutes', type: 'number', min: 1, max: 30 },
  max_evidence_size_mb: { label: 'Max Evidence File Size', unit: 'MB', type: 'number', min: 1, max: 100 },
  allowed_evidence_types: { label: 'Allowed Evidence Types', type: 'text' },
  default_sla_days: { label: 'Default Query SLA', unit: 'days', type: 'number', min: 1, max: 365 },
  evidence_staleness_months: { label: 'Evidence Staleness Threshold', unit: 'months', type: 'number', min: 1, max: 60 },
  max_login_attempts: { label: 'Max Login Attempts', type: 'number', min: 1, max: 20 },
  lockout_duration_minutes: { label: 'Lockout Duration', unit: 'minutes', type: 'number', min: 1, max: 120 },
  password_policy_enabled: { label: 'Password Auth Enabled', type: 'boolean' },
  export_expiry_hours: { label: 'Export Download Expiry', unit: 'hours', type: 'number', min: 1, max: 168 },
  export_retention_days: { label: 'Export Retention', unit: 'days', type: 'number', min: 1, max: 90 },
};

/**
 * /settings/platform — Platform admin page for managing platform-wide defaults.
 */
export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingKey, setEditingKey] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await listPlatformSettings();
      setSettings(data.data || []);
    } catch {
      toast.error('Failed to load platform settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);

  const startEdit = (setting) => {
    setEditingKey(setting.key);
    setEditValue(String(setting.value));
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditValue('');
  };

  const saveEdit = async (key) => {
    const meta = SETTING_META[key];
    let parsed = editValue;

    if (meta?.type === 'number') {
      parsed = Number(editValue);
      if (isNaN(parsed)) { toast.error('Must be a number'); return; }
      if (meta.min !== undefined && parsed < meta.min) { toast.error(`Minimum is ${meta.min}`); return; }
      if (meta.max !== undefined && parsed > meta.max) { toast.error(`Maximum is ${meta.max}`); return; }
    } else if (meta?.type === 'boolean') {
      parsed = editValue === 'true';
    }

    setSaving(true);
    try {
      await updatePlatformSettings({ [key]: parsed });
      toast.success('Setting updated');
      setEditingKey(null);
      setEditValue('');
      fetchSettings();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const formatValue = (key, value) => {
    const meta = SETTING_META[key];
    if (meta?.type === 'boolean') return value ? 'Yes' : 'No';
    if (meta?.unit) return `${value} ${meta.unit}`;
    return String(value);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Platform Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Manage platform-wide default settings. Organizations can override these values.</p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-gray-400">
          <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
          Loading settings...
        </div>
      ) : settings.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center">
          <Settings size={48} className="mx-auto mb-3 text-gray-300" />
          <p className="text-sm font-medium text-gray-500">No settings configured</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Setting</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Value</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Description</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {settings.map((s) => {
                const meta = SETTING_META[s.key];
                const isEditing = editingKey === s.key;

                return (
                  <tr key={s.key} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-gray-900">{meta?.label || s.key}</p>
                      <p className="text-xs font-mono text-gray-400">{s.key}</p>
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          {meta?.type === 'boolean' ? (
                            <select
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="rounded border border-gray-300 px-2 py-1 text-sm"
                            >
                              <option value="true">Yes</option>
                              <option value="false">No</option>
                            </select>
                          ) : (
                            <input
                              type={meta?.type === 'number' ? 'number' : 'text'}
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              min={meta?.min}
                              max={meta?.max}
                              className="w-40 rounded border border-gray-300 px-2 py-1 text-sm"
                              onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(s.key); if (e.key === 'Escape') cancelEdit(); }}
                              autoFocus
                            />
                          )}
                          {meta?.unit && <span className="text-xs text-gray-400">{meta.unit}</span>}
                          <button onClick={() => saveEdit(s.key)} disabled={saving} className="rounded p-1 text-green-600 hover:bg-green-50" title="Save">
                            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                          </button>
                          <button onClick={cancelEdit} className="rounded p-1 text-gray-400 hover:bg-gray-100" title="Cancel">
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-700">{formatValue(s.key, s.value)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500 max-w-xs">{s.description || '—'}</td>
                    <td className="px-4 py-3">
                      {!isEditing && (
                        <div className="flex justify-end">
                          <button onClick={() => startEdit(s)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600" title="Edit">
                            <Edit2 size={16} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
