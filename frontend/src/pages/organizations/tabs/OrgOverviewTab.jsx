import { useState } from 'react';
import { Save, Shield, Ban, RotateCcw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { updateOrganization, toggleSdf, reactivateOrg } from '../../../api/organizations.js';
import { useAuth } from '../../../hooks/useAuth.js';
import Button from '../../../components/Button.jsx';
import ConfirmModal from '../../../components/ConfirmModal.jsx';
import SuspendOrgModal from '../SuspendOrgModal.jsx';
import DeleteOrgModal from '../DeleteOrgModal.jsx';
import SdfDecisionModal from '../SdfDecisionModal.jsx';

const SIZE_LABELS = { micro: 'Micro', small: 'Small', medium: 'Medium', large: 'Large', enterprise: 'Enterprise' };
const STATUS_COLORS = {
  active: 'bg-green-100 text-green-800',
  suspended: 'bg-red-100 text-red-800',
  inactive: 'bg-gray-100 text-gray-600',
  deleted: 'bg-gray-200 text-gray-500',
};

/**
 * @param {{ org: object, onUpdate: () => void, onDelete?: () => void }} props
 */
export default function OrgOverviewTab({ org, onUpdate, onDelete }) {
  const { user } = useAuth();
  const isPlatformAdmin = user?.isPlatformAdmin;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sdfModal, setSdfModal] = useState(false);
  const [sdfSaving, setSdfSaving] = useState(false);
  const [sdfDate, setSdfDate] = useState('');
  const [suspendModal, setSuspendModal] = useState(false);
  const [reactivateModal, setReactivateModal] = useState(false);
  const [reactivating, setReactivating] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [sdfDecisionModal, setSdfDecisionModal] = useState(null);
  const isDeleted = org.status === 'deleted';
  const [form, setForm] = useState({
    name: org.name || '',
    industry: org.industry || '',
    size: org.size || '',
    cin: org.cin || '',
    gstin: org.gstin || '',
    primaryContactName: org.primaryContactName || '',
    primaryContactEmail: org.primaryContactEmail || '',
    primaryContactPhone: org.primaryContactPhone || '',
    addressLine1: org.addressLine1 || '',
    addressLine2: org.addressLine2 || '',
    city: org.city || '',
    state: org.state || '',
    pincode: org.pincode || '',
  });

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {};
      for (const [k, v] of Object.entries(form)) {
        if (v !== (org[k] || '')) payload[k] = v || null;
      }
      if (Object.keys(payload).length) {
        await updateOrganization(org.id, payload);
        toast.success('Organization updated');
      }
      setEditing(false);
      onUpdate();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSdfToggle = async () => {
    setSdfSaving(true);
    try {
      const { data } = await toggleSdf(org.id, {
        isSdf: !org.isSdf,
        sdfEffectiveDate: !org.isSdf ? (sdfDate || new Date().toISOString().slice(0, 10)) : null,
      });
      setSdfModal(false);

      if (data.sdfDecisionRequired && data.activeAudits?.length) {
        toast.success('SDF status enabled');
        onUpdate();
        setSdfDecisionModal(data.activeAudits);
      } else {
        toast.success(org.isSdf ? 'SDF status removed' : 'SDF status enabled');
        onUpdate();
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to toggle SDF');
    } finally {
      setSdfSaving(false);
    }
  };

  const handleReactivate = async () => {
    setReactivating(true);
    try {
      await reactivateOrg(org.id);
      toast.success(`${org.name} has been reactivated`);
      setReactivateModal(false);
      onUpdate();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to reactivate organization');
    } finally {
      setReactivating(false);
    }
  };

  const Field = ({ label, value }) => (
    <div>
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-gray-900">{value || '—'}</dd>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{org.subOrgCount ?? 0}</p>
          <p className="text-xs text-gray-500">Sub-Orgs</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
          <p className="text-2xl font-bold text-gray-900">{org.userCount ?? 0}</p>
          <p className="text-xs text-gray-500">Users</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
          <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[org.status]}`}>
            {org.status}
          </span>
          <p className="mt-1 text-xs text-gray-500">Status</p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
          {org.isSdf ? (
            <span className="inline-flex items-center gap-1 text-amber-700"><Shield size={16} /> SDF</span>
          ) : (
            <span className="text-sm text-gray-400">Not SDF</span>
          )}
          <p className="mt-1 text-xs text-gray-500">SDF Status</p>
        </div>
      </div>

      {/* Details */}
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-gray-900">Organization Details</h3>
          {!isDeleted && (
            <div className="flex gap-2">
              {isPlatformAdmin && org.status === 'active' && (
                <Button size="sm" variant="danger" onClick={() => setSuspendModal(true)}>
                  <Ban size={14} className="mr-1" />
                  Suspend
                </Button>
              )}
              {isPlatformAdmin && org.status === 'suspended' && (
                <Button size="sm" variant="primary" onClick={() => setReactivateModal(true)}>
                  <RotateCcw size={14} className="mr-1" />
                  Reactivate
                </Button>
              )}
              {isPlatformAdmin && (
                <Button size="sm" variant={org.isSdf ? 'danger' : 'primary'} onClick={() => { setSdfDate(''); setSdfModal(true); }}>
                  <Shield size={14} className="mr-1" />
                  {org.isSdf ? 'Remove SDF' : 'Enable SDF'}
                </Button>
              )}
              {isPlatformAdmin && (
                <Button size="sm" variant="danger" onClick={() => setDeleteModal(true)}>
                  <Trash2 size={14} className="mr-1" />
                  Delete
                </Button>
              )}
              {!editing ? (
                <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>Edit</Button>
              ) : (
                <>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
                  <Button size="sm" onClick={handleSave} disabled={saving}>
                    <Save size={14} className="mr-1" />{saving ? 'Saving...' : 'Save'}
                  </Button>
                </>
              )}
            </div>
          )}
        </div>

        {editing ? (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              ['name', 'Name', 'text'], ['industry', 'Industry', 'text'],
              ['size', 'Size', 'select'], ['cin', 'CIN', 'text'],
              ['gstin', 'GSTIN', 'text'], ['primaryContactName', 'Contact Name', 'text'],
              ['primaryContactEmail', 'Contact Email', 'email'], ['primaryContactPhone', 'Contact Phone', 'tel'],
              ['addressLine1', 'Address Line 1', 'text'], ['addressLine2', 'Address Line 2', 'text'],
              ['city', 'City', 'text'], ['state', 'State', 'text'], ['pincode', 'Pincode', 'text'],
            ].map(([field, label, type]) => (
              <div key={field}>
                <label className="block text-sm font-medium text-gray-700">{label}</label>
                {type === 'select' ? (
                  <select value={form[field]} onChange={set(field)}
                    className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                    <option value="">—</option>
                    {Object.entries(SIZE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                ) : (
                  <input type={type} value={form[field]} onChange={set(field)}
                    className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
                )}
              </div>
            ))}
          </div>
        ) : (
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Name" value={org.name} />
            <Field label="Industry" value={org.industry} />
            <Field label="Size" value={SIZE_LABELS[org.size]} />
            <Field label="CIN" value={org.cin} />
            <Field label="GSTIN" value={org.gstin} />
            <Field label="Contact Name" value={org.primaryContactName} />
            <Field label="Contact Email" value={org.primaryContactEmail} />
            <Field label="Contact Phone" value={org.primaryContactPhone} />
            <Field label="Address" value={[org.addressLine1, org.addressLine2, org.city, org.state, org.pincode].filter(Boolean).join(', ')} />
            {org.isSdf && <Field label="SDF Effective Date" value={org.sdfEffectiveDate} />}
            {org.suspendedAt && <Field label="Suspended At" value={new Date(org.suspendedAt).toLocaleString()} />}
            {org.suspendedReason && <Field label="Suspension Reason" value={org.suspendedReason} />}
          </dl>
        )}
      </div>

      {/* SDF confirmation modal */}
      <ConfirmModal
        open={sdfModal}
        title={org.isSdf ? 'Remove SDF Status' : 'Enable SDF Status'}
        message={
          org.isSdf
            ? 'Removing SDF status will remove the additional compliance obligations from future audits.'
            : 'Enabling SDF will add additional obligations to all future audits from the effective date. This reflects the organization\'s designation as a Significant Data Fiduciary under the DPDPA.'
        }
        confirmLabel={org.isSdf ? 'Remove SDF' : 'Enable SDF'}
        variant={org.isSdf ? 'danger' : 'primary'}
        loading={sdfSaving}
        onConfirm={handleSdfToggle}
        onCancel={() => setSdfModal(false)}
      />
      {sdfModal && !org.isSdf && (
        <div className="fixed inset-0 z-[51] flex items-end justify-center pb-40">
          <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-lg">
            <label className="block text-sm font-medium text-gray-700">SDF Effective Date</label>
            <input type="date" value={sdfDate} onChange={(e) => setSdfDate(e.target.value)}
              className="mt-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
          </div>
        </div>
      )}

      {/* Suspend modal */}
      <SuspendOrgModal
        open={suspendModal}
        org={org}
        onClose={() => setSuspendModal(false)}
        onDone={() => { setSuspendModal(false); onUpdate(); }}
      />

      {/* Reactivate confirmation modal */}
      <ConfirmModal
        open={reactivateModal}
        title="Reactivate Organization"
        message={`Reactivating "${org.name}" will restore access for all members${(org.subOrgCount ?? 0) > 0 ? ` and ${org.subOrgCount} sub-organization${org.subOrgCount > 1 ? 's' : ''}` : ''}. Paused audits will be resumed and frozen queries will restart their SLA timers.`}
        confirmLabel="Reactivate"
        variant="primary"
        loading={reactivating}
        onConfirm={handleReactivate}
        onCancel={() => setReactivateModal(false)}
      />

      {/* Delete modal */}
      <DeleteOrgModal
        open={deleteModal}
        org={org}
        onClose={() => setDeleteModal(false)}
        onDone={() => { setDeleteModal(false); onDelete ? onDelete() : onUpdate(); }}
      />

      {/* SDF decision modal for active audits */}
      <SdfDecisionModal
        open={!!sdfDecisionModal}
        audits={sdfDecisionModal || []}
        onClose={() => setSdfDecisionModal(null)}
        onDone={() => { setSdfDecisionModal(null); onUpdate(); }}
      />
    </div>
  );
}
