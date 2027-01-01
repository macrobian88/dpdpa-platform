import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';
import { createFramework } from '../../api/frameworks.js';
import Button from '../../components/Button.jsx';

/**
 * @returns {JSX.Element}
 */
export default function CreateFrameworkPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', description: '', type: '', version: '1.0' });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await createFramework(form);
      toast.success('Framework created');
      navigate(`/frameworks/${data.data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create framework');
    } finally {
      setSubmitting(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <button onClick={() => navigate('/frameworks')} className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700">
        <ArrowLeft size={16} className="mr-1" /> Back to Frameworks
      </button>

      <h1 className="text-2xl font-bold text-gray-900">New Framework</h1>

      <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-gray-200 bg-white p-6">
        <div>
          <label className="block text-sm font-medium text-gray-700">Name *</label>
          <input
            required
            value={form.name}
            onChange={set('name')}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            placeholder="DPDPA Compliance Framework"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={set('description')}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
            placeholder="A comprehensive framework for..."
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Type</label>
            <input
              value={form.type}
              onChange={set('type')}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              placeholder="e.g. regulatory, internal"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Version *</label>
            <input
              required
              value={form.version}
              onChange={set('version')}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              placeholder="1.0"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" type="button" onClick={() => navigate('/frameworks')}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting || !form.name || !form.version}>
            {submitting ? 'Creating...' : 'Create Framework'}
          </Button>
        </div>
      </form>
    </div>
  );
}
