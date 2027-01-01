import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { createOrganization, listOrganizations } from '../../api/organizations.js';
import Button from '../../components/Button.jsx';

const SIZE_OPTIONS = ['micro', 'small', 'medium', 'large', 'enterprise'];
const INDUSTRY_OPTIONS = [
  'Technology', 'Finance', 'Healthcare', 'Education', 'Manufacturing',
  'Retail', 'Telecom', 'Government', 'Legal', 'Other',
];

const INITIAL = {
  name: '', parentOrgId: '', industry: '', size: '',
  cin: '', gstin: '', isSdf: false, sdfEffectiveDate: '',
  primaryContactName: '', primaryContactEmail: '', primaryContactPhone: '',
  addressLine1: '', addressLine2: '', city: '', state: '', pincode: '',
};

/**
 * Organization creation form at /organizations/new.
 * @returns {JSX.Element}
 */
export default function CreateOrganizationPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(INITIAL);
  const [saving, setSaving] = useState(false);
  const [parentOrgs, setParentOrgs] = useState([]);

  useEffect(() => {
    listOrganizations({ limit: 100, status: 'active' })
      .then(({ data }) => setParentOrgs(data.data))
      .catch(() => {});
  }, []);

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'isSdf' && !value) next.sdfEffectiveDate = '';
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim() };
      if (!payload.parentOrgId) delete payload.parentOrgId;
      if (!payload.industry) delete payload.industry;
      if (!payload.size) delete payload.size;
      if (!payload.isSdf) { delete payload.isSdf; delete payload.sdfEffectiveDate; }
      for (const k of ['cin', 'gstin', 'primaryContactName', 'primaryContactEmail', 'primaryContactPhone', 'addressLine1', 'addressLine2', 'city', 'state', 'pincode']) {
        if (!payload[k]?.trim()) delete payload[k];
      }
      const { data } = await createOrganization(payload);
      toast.success('Organization created');
      navigate(`/organizations/${data.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create organization');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/organizations')} className="rounded-lg p-1.5 hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-2xl font-bold text-gray-900">New Organization</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic info */}
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="text-base font-semibold text-gray-900">Basic Information</h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="org-name" className="block text-sm font-medium text-gray-700">Organization Name *</label>
              <input id="org-name" type="text" required value={form.name} onChange={set('name')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="org-parent" className="block text-sm font-medium text-gray-700">Parent Organization</label>
              <select id="org-parent" value={form.parentOrgId} onChange={set('parentOrgId')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">None (root org)</option>
                {parentOrgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="org-industry" className="block text-sm font-medium text-gray-700">Industry</label>
              <select id="org-industry" value={form.industry} onChange={set('industry')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Select...</option>
                {INDUSTRY_OPTIONS.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="org-size" className="block text-sm font-medium text-gray-700">Size</label>
              <select id="org-size" value={form.size} onChange={set('size')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Select...</option>
                {SIZE_OPTIONS.map((s) => <option key={s} value={s} className="capitalize">{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="org-cin" className="block text-sm font-medium text-gray-700">CIN</label>
              <input id="org-cin" type="text" value={form.cin} onChange={set('cin')} maxLength={21}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="org-gstin" className="block text-sm font-medium text-gray-700">GSTIN</label>
              <input id="org-gstin" type="text" value={form.gstin} onChange={set('gstin')} maxLength={15}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
          </div>
        </section>

        {/* SDF toggle */}
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="text-base font-semibold text-gray-900">Significant Data Fiduciary (SDF)</h3>
          <div className="mt-4 flex items-start gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isSdf} onChange={set('isSdf')}
                className="h-4 w-4 rounded border-gray-300 text-primary-600" />
              Mark as SDF
            </label>
            {form.isSdf && (
              <div>
                <label htmlFor="sdf-date" className="block text-sm font-medium text-gray-700">Effective Date</label>
                <input id="sdf-date" type="date" value={form.sdfEffectiveDate} onChange={set('sdfEffectiveDate')}
                  className="mt-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
              </div>
            )}
          </div>
        </section>

        {/* Contact */}
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="text-base font-semibold text-gray-900">Primary Contact</h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="pc-name" className="block text-sm font-medium text-gray-700">Name</label>
              <input id="pc-name" type="text" value={form.primaryContactName} onChange={set('primaryContactName')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="pc-email" className="block text-sm font-medium text-gray-700">Email</label>
              <input id="pc-email" type="email" value={form.primaryContactEmail} onChange={set('primaryContactEmail')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="pc-phone" className="block text-sm font-medium text-gray-700">Phone</label>
              <input id="pc-phone" type="tel" value={form.primaryContactPhone} onChange={set('primaryContactPhone')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
          </div>
        </section>

        {/* Address */}
        <section className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="text-base font-semibold text-gray-900">Address</h3>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="addr-1" className="block text-sm font-medium text-gray-700">Address Line 1</label>
              <input id="addr-1" type="text" value={form.addressLine1} onChange={set('addressLine1')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="addr-2" className="block text-sm font-medium text-gray-700">Address Line 2</label>
              <input id="addr-2" type="text" value={form.addressLine2} onChange={set('addressLine2')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="addr-city" className="block text-sm font-medium text-gray-700">City</label>
              <input id="addr-city" type="text" value={form.city} onChange={set('city')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="addr-state" className="block text-sm font-medium text-gray-700">State</label>
              <input id="addr-state" type="text" value={form.state} onChange={set('state')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="addr-pin" className="block text-sm font-medium text-gray-700">Pincode</label>
              <input id="addr-pin" type="text" value={form.pincode} onChange={set('pincode')} maxLength={10}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <Button variant="secondary" type="button" onClick={() => navigate('/organizations')}>Cancel</Button>
          <Button type="submit" disabled={saving}>
            <Save size={14} className="mr-1" />
            {saving ? 'Creating...' : 'Create Organization'}
          </Button>
        </div>
      </form>
    </div>
  );
}
