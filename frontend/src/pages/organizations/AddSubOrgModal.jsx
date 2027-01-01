import { useState } from 'react';
import { X, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { createSubOrg } from '../../api/organizations.js';
import Button from '../../components/Button.jsx';

const SIZE_OPTIONS = [
  { value: 'micro', label: 'Micro' },
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
  { value: 'enterprise', label: 'Enterprise' },
];

/**
 * Modal form for creating a sub-organization.
 * Pre-fills industry from parent org data.
 * @param {{ open: boolean, parentOrg: object, onClose: () => void, onCreated: () => void }} props
 */
export default function AddSubOrgModal({ open, parentOrg, onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    industry: parentOrg?.industry || '',
    size: '',
    primaryContactName: '',
    primaryContactEmail: '',
    primaryContactPhone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const payload = { name: form.name.trim() };
      if (form.industry.trim()) payload.industry = form.industry.trim();
      if (form.size) payload.size = form.size;
      for (const k of ['primaryContactName', 'primaryContactEmail', 'primaryContactPhone', 'addressLine1', 'addressLine2', 'city', 'state', 'pincode']) {
        if (form[k]?.trim()) payload[k] = form[k].trim();
      }
      await createSubOrg(parentOrg.id, payload);
      toast.success('Sub-organization created');
      onCreated();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create sub-organization');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">
            Add Sub-Organization under {parentOrg.name}
          </h3>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-4">
          <div>
            <label htmlFor="sub-name" className="block text-sm font-medium text-gray-700">Name *</label>
            <input id="sub-name" type="text" required value={form.name} onChange={set('name')}
              className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="sub-industry" className="block text-sm font-medium text-gray-700">Industry</label>
              <input id="sub-industry" type="text" value={form.industry} onChange={set('industry')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="sub-size" className="block text-sm font-medium text-gray-700">Size</label>
              <select id="sub-size" value={form.size} onChange={set('size')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                <option value="">Select...</option>
                {SIZE_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label htmlFor="sub-pc-name" className="block text-sm font-medium text-gray-700">Contact Name</label>
              <input id="sub-pc-name" type="text" value={form.primaryContactName} onChange={set('primaryContactName')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="sub-pc-email" className="block text-sm font-medium text-gray-700">Contact Email</label>
              <input id="sub-pc-email" type="email" value={form.primaryContactEmail} onChange={set('primaryContactEmail')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="sub-pc-phone" className="block text-sm font-medium text-gray-700">Contact Phone</label>
              <input id="sub-pc-phone" type="tel" value={form.primaryContactPhone} onChange={set('primaryContactPhone')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label htmlFor="sub-addr1" className="block text-sm font-medium text-gray-700">Address Line 1</label>
              <input id="sub-addr1" type="text" value={form.addressLine1} onChange={set('addressLine1')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="sub-city" className="block text-sm font-medium text-gray-700">City</label>
              <input id="sub-city" type="text" value={form.city} onChange={set('city')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
            <div>
              <label htmlFor="sub-state" className="block text-sm font-medium text-gray-700">State</label>
              <input id="sub-state" type="text" value={form.state} onChange={set('state')}
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500" />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-200 pt-4">
            <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              <Save size={14} className="mr-1" />
              {saving ? 'Creating...' : 'Create Sub-Org'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
