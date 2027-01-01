import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  listPlatformTemplates,
  createPlatformTemplate,
  updatePlatformTemplate,
  deletePlatformTemplate,
} from '../../api/queryTemplates.js';
import Button from '../../components/Button.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';

const PRIORITY_COLORS = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-green-100 text-green-700',
};

/**
 * Platform-admin page: manage global query templates.
 * @returns {JSX.Element}
 */
export default function QueryTemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await listPlatformTemplates();
      setTemplates(data.data || []);
    } catch {
      toast.error('Failed to load templates');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deletePlatformTemplate(deleteTarget.id);
      toast.success('Template deleted');
      setDeleteTarget(null);
      fetch();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete template');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Query Templates</h1>
          <p className="mt-1 text-sm text-gray-500">Reusable templates for raising audit queries across all organizations</p>
        </div>
        <Button variant="primary" onClick={() => setModal({ mode: 'create' })}>
          <Plus size={16} className="mr-1" /> Create Template
        </Button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading templates...</div>
      ) : templates.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-16 text-center">
          <FileText size={48} className="mx-auto mb-3 text-gray-300" />
          <p className="text-sm font-medium text-gray-500">No templates yet</p>
          <p className="mt-1 text-xs text-gray-400">Create your first query template to standardize queries across audits</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Subject</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Priority</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">SLA Days</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {templates.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-medium text-gray-900">{t.name}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate">{t.subject}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${PRIORITY_COLORS[t.defaultPriority]}`}>
                      {t.defaultPriority}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{t.defaultSlaDays}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${t.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {t.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => setModal({ mode: 'edit', template: t })}
                        className="rounded p-1.5 text-gray-400 hover:bg-blue-50 hover:text-blue-600"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(t)}
                        className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit modal */}
      {modal && (
        <TemplateFormModal
          mode={modal.mode}
          template={modal.template}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); fetch(); }}
        />
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <ConfirmModal
          title="Delete Template"
          message={`Are you sure you want to delete "${deleteTarget.name}"? This cannot be undone.`}
          confirmLabel="Delete"
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

function TemplateFormModal({ mode, template, onClose, onSaved }) {
  const isEdit = mode === 'edit';
  const [name, setName] = useState(isEdit ? template.name : '');
  const [subject, setSubject] = useState(isEdit ? template.subject : '');
  const [description, setDescription] = useState(isEdit ? template.description : '');
  const [defaultPriority, setDefaultPriority] = useState(isEdit ? template.defaultPriority : 'medium');
  const [defaultSlaDays, setDefaultSlaDays] = useState(isEdit ? template.defaultSlaDays : 7);
  const [isActive, setIsActive] = useState(isEdit ? template.isActive : true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { name, subject, description, defaultPriority, defaultSlaDays: Number(defaultSlaDays), isActive };
      if (isEdit) {
        await updatePlatformTemplate(template.id, payload);
        toast.success('Template updated');
      } else {
        await createPlatformTemplate(payload);
        toast.success('Template created');
      }
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || `Failed to ${isEdit ? 'update' : 'create'} template`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl">
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4">
            <h3 className="text-lg font-semibold text-gray-900">{isEdit ? 'Edit Template' : 'Create Template'}</h3>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Name *</label>
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} required maxLength={255} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="e.g. Data Processing Compliance Check" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Subject *</label>
                <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={255} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="Query subject line" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Description *</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} required rows={4} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="Detailed template description..." />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Default Priority</label>
                  <select value={defaultPriority} onChange={(e) => setDefaultPriority(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">SLA Days</label>
                  <input type="number" min={1} max={365} value={defaultSlaDays} onChange={(e) => setDefaultSlaDays(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" />
                </div>
              </div>

              {isEdit && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-gray-300 text-primary-600" />
                  <span className="text-sm text-gray-700">Active</span>
                </label>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={saving || !name.trim() || !subject.trim() || !description.trim()}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Template'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
