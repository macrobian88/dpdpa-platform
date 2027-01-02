import { useState, useEffect, useCallback } from 'react';
import { Settings, Save, Loader2, RotateCcw, Check, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { getOrgSettings, updateOrgSettings, deleteOrgSetting } from '../../../api/settings.js';
import Button from '../../../components/Button.jsx';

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
 * Organization settings tab — shows merged settings with override/revert controls.
 * @param {{ orgId: string }} props
 */
export default function OrgSettingsTab({ orgId }) {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [editingKey, setEditingKey] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getOrgSettings(orgId);
      setSettings(data.data || {});
    } catch {
      toast.error('Failed to load organization settings');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => { fetchSettings(); }, [fetchSettings]);

  const startEdit = (key, currentValue) => {
    setEditingKey(key);
    setEditValue(String(currentValue));
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setEditValue('');
  };

  const saveOverride = async (key) => {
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
      await updateOrgSettings(orgId, { [key]: parsed });
      toast.success('Setting override saved');
      setEditingKey(null);
      setEditValue('');
      fetchSettings();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const revertToDefault = async (key) => {
    try {
      await deleteOrgSetting(orgId, key);
      toast.success('Reverted to platform default');
      fetchSettings();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to revert');
    }
  };

  const formatValue = (key, value) => {
    const meta = SETTING_META[key];
    if (meta?.type === 'boolean') return value ? 'Yes' : 'No';
    if (meta?.unit) return `${value} ${meta.unit}`;
    return String(value);
  };

  const entries = Object.entries(settings).sort(([a], [b]) => a.localeCompare(b));

  if (loading) {
    return (
      <div className="py-12 text-center text-gray-400">
        <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
        Loading settings...
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center">
        <Settings size={48} className="mx-auto mb-3 text-gray-300" />
        <p className="text-sm font-medium text-gray-500">No settings available</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Organization Settings</h2>
        <p className="text-sm text-gray-500">Override platform defaults for this organization. Revert to restore the platform default.</p>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Setting</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Platform Default</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Org Value</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {entries.map(([key, info]) => {
              const meta = SETTING_META[key];
              const isOverridden = info.source === 'tenant';
              const isEditing = editingKey === key;

              return (
                <tr key={key} className={`hover:bg-gray-50 ${isOverridden ? 'bg-blue-50/30' : ''}`}>
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-gray-900">{meta?.label || key}</p>
                    {info.description && <p className="text-xs text-gray-400">{info.description}</p>}
                  </td>
                  <td className="px-4 py-3">
                    {isOverridden ? (
                      <span className="text-sm text-gray-400 line-through">
                        {formatValue(key, info.value)}
                      </span>
                    ) : (
                      <span className="text-sm text-gray-600">{formatValue(key, info.value)}</span>
                    )}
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
                            className="w-36 rounded border border-gray-300 px-2 py-1 text-sm"
                            onKeyDown={(e) => { if (e.key === 'Enter') saveOverride(key); if (e.key === 'Escape') cancelEdit(); }}
                            autoFocus
                          />
                        )}
                        {meta?.unit && <span className="text-xs text-gray-400">{meta.unit}</span>}
                        <button onClick={() => saveOverride(key)} disabled={saving} className="rounded p-1 text-green-600 hover:bg-green-50">
                          {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                        </button>
                        <button onClick={cancelEdit} className="rounded p-1 text-gray-400 hover:bg-gray-100">
                          <X size={14} />
                        </button>
                      </div>
                    ) : isOverridden ? (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="text-sm font-medium text-blue-700">{formatValue(key, info.value)}</span>
                        <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-600">Override</span>
                      </span>
                    ) : (
                      <span className="text-sm text-gray-400 italic">Using default</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      {!isEditing && (
                        <button
                          onClick={() => startEdit(key, info.value)}
                          className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                          title="Override"
                        >
                          <Save size={14} />
                        </button>
                      )}
                      {isOverridden && !isEditing && (
                        <button
                          onClick={() => revertToDefault(key)}
                          className="rounded p-1.5 text-gray-400 hover:bg-amber-50 hover:text-amber-600"
                          title="Revert to platform default"
                        >
                          <RotateCcw size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
