import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { createAudit } from '../../api/audits.js';
import { listOrganizations } from '../../api/organizations.js';
import { listFrameworks } from '../../api/frameworks.js';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../../components/Button.jsx';

/**
 * @returns {JSX.Element}
 */
export default function CreateAuditPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [orgs, setOrgs] = useState([]);
  const [frameworks, setFrameworks] = useState([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    organizationId: '',
    frameworkId: '',
    title: '',
    description: '',
    auditPeriodStart: '',
    auditPeriodEnd: '',
  });

  const selectedOrg = orgs.find((o) => o.id === form.organizationId);
  const isSdf = selectedOrg?.isSdf;

  useEffect(() => {
    listOrganizations({ status: 'active', limit: 200 })
      .then(({ data }) => {
        let orgList = data.data || [];
        if (!user?.isPlatformAdmin) {
          const myOrgIds = new Set((user?.memberships || []).map((m) => m.orgId));
          orgList = orgList.filter((o) => myOrgIds.has(o.id));
        }
        setOrgs(orgList);
      })
      .catch(() => toast.error('Failed to load organizations'));

    listFrameworks({ status: 'published', limit: 200 })
      .then(({ data }) => setFrameworks(data.data || []))
      .catch(() => toast.error('Failed to load frameworks'));
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.organizationId || !form.frameworkId || !form.title.trim()) {
      toast.error('Organization, framework, and title are required');
      return;
    }
    setSaving(true);
    try {
      const { data } = await createAudit(form.organizationId, {
        frameworkId: form.frameworkId,
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        auditPeriodStart: form.auditPeriodStart || undefined,
        auditPeriodEnd: form.auditPeriodEnd || undefined,
      });
      toast.success(`Audit created with ${data.data.controlCount} controls`);
      navigate(`/audits/${data.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create audit');
    } finally {
      setSaving(false);
    }
  };

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/audits')} className="rounded p-1 hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Create Audit</h1>
          <p className="text-sm text-gray-500">Start a new compliance assessment</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-gray-200 bg-white p-6">
        <div>
          <label className="block text-sm font-medium text-gray-700">Organization *</label>
          <select
            value={form.organizationId}
            onChange={set('organizationId')}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            required
          >
            <option value="">Select organization...</option>
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        </div>

        {isSdf && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
            <Shield size={18} className="text-amber-600" />
            <p className="text-sm text-amber-800">
              This organization is a Significant Data Fiduciary. SDF obligations will be included in the audit.
            </p>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700">Framework *</label>
          <select
            value={form.frameworkId}
            onChange={set('frameworkId')}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            required
          >
            <option value="">Select framework...</option>
            {frameworks.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} (v{f.version})
                {f.isDefault ? ' — Default' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Title *</label>
          <input
            type="text"
            value={form.title}
            onChange={set('title')}
            placeholder="e.g., Q1 2027 DPDPA Assessment"
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            maxLength={500}
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <textarea
            value={form.description}
            onChange={set('description')}
            rows={3}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            maxLength={5000}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Period Start</label>
            <input
              type="date"
              value={form.auditPeriodStart}
              onChange={set('auditPeriodStart')}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Period End</label>
            <input
              type="date"
              value={form.auditPeriodEnd}
              onChange={set('auditPeriodEnd')}
              min={form.auditPeriodStart || undefined}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
          <Button type="button" variant="secondary" onClick={() => navigate('/audits')}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Creating...' : 'Create Audit'}
          </Button>
        </div>
      </form>
    </div>
  );
}
