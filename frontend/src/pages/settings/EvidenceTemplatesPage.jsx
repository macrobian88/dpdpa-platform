import { useState, useEffect, useCallback } from 'react';
import {
  FileText, Plus, Trash2, Download, Edit2, X, Upload, Loader2,
  Search, ChevronDown,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  listPlatformTemplates, createPlatformTemplate, updatePlatformTemplate,
  deletePlatformTemplate, downloadTemplate,
} from '../../api/evidence.js';
import Button from '../../components/Button.jsx';

/**
 * /settings/evidence-templates — Platform admin page for managing evidence templates.
 */
export default function EvidenceTemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);

  const fetchTemplates = useCallback(async () => {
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

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const filtered = search
    ? templates.filter((t) =>
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        (t.description || '').toLowerCase().includes(search.toLowerCase())
      )
    : templates;

  const handleDownload = async (id) => {
    try {
      const { data } = await downloadTemplate(id);
      const a = document.createElement('a');
      a.href = data.data.url;
      a.download = data.data.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Download failed');
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;
    try {
      await deletePlatformTemplate(deleteModal.id);
      toast.success('Template deleted');
      setDeleteModal(null);
      fetchTemplates();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Evidence Templates</h1>
          <p className="mt-1 text-sm text-gray-500">Manage platform-wide evidence templates that are available to all organizations</p>
        </div>
        <Button variant="primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} className="mr-1" /> Upload Template
        </Button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search templates..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-sm"
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-12 text-center text-gray-400">
          <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
          Loading templates...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center">
          <FileText size={48} className="mx-auto mb-3 text-gray-300" />
          <p className="text-sm font-medium text-gray-500">
            {search ? 'No templates matching your search' : 'No templates yet'}
          </p>
          {!search && (
            <p className="mt-1 text-xs text-gray-400">Upload evidence templates to help organizations with their compliance documentation</p>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Description</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Linked Control</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">File</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-medium text-gray-900">{t.name}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 max-w-xs truncate">{t.description || '—'}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {t.control ? (
                      <span className="font-mono text-xs">{t.control.controlRef}</span>
                    ) : (
                      <span className="text-gray-400">All controls</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5 text-sm text-gray-600">
                      <FileText size={14} className="text-gray-400" />
                      <span className="truncate max-w-[150px]">{t.fileName}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${t.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {t.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => handleDownload(t.id)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600" title="Download">
                        <Download size={16} />
                      </button>
                      <button onClick={() => setEditModal(t)} className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600" title="Edit">
                        <Edit2 size={16} />
                      </button>
                      <button onClick={() => setDeleteModal(t)} className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500" title="Delete">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <CreateTemplateModal
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); fetchTemplates(); }}
        />
      )}

      {/* Edit Modal */}
      {editModal && (
        <EditTemplateModal
          template={editModal}
          onClose={() => setEditModal(null)}
          onUpdated={() => { setEditModal(null); fetchTemplates(); }}
        />
      )}

      {/* Delete confirmation */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl">
            <div className="px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">Delete Template</h3>
              <p className="mt-2 text-sm text-gray-600">
                Are you sure you want to delete &ldquo;{deleteModal.name}&rdquo;? This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
              <Button variant="secondary" onClick={() => setDeleteModal(null)}>Cancel</Button>
              <Button variant="danger" onClick={handleDelete}>Delete</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CreateTemplateModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [controlId, setControlId] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) { toast.error('Please select a file'); return; }

    setLoading(true);
    const formData = new FormData();
    formData.append('name', name);
    if (description) formData.append('description', description);
    if (controlId) formData.append('control_id', controlId);
    formData.append('file', file);

    try {
      await createPlatformTemplate(formData);
      toast.success('Template created');
      onCreated();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create template');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl">
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Upload Template</h3>
              <button type="button" onClick={onClose} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Name *</label>
                <input
                  type="text" value={name} onChange={(e) => setName(e.target.value)}
                  required maxLength={255}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Template name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Description</label>
                <textarea
                  value={description} onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Brief description of this template..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">File *</label>
                <div className="mt-1">
                  {file ? (
                    <div className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
                      <FileText size={16} className="text-gray-400" />
                      <span className="flex-1 truncate text-sm text-gray-700">{file.name}</span>
                      <button type="button" onClick={() => setFile(null)} className="rounded p-1 text-gray-400 hover:text-red-500">
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-dashed border-gray-300 px-4 py-3 text-sm text-gray-500 hover:border-primary-400 hover:text-primary-600">
                      <Upload size={16} /> Choose file
                      <input type="file" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
            <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={loading || !name.trim() || !file}>
              {loading ? 'Uploading...' : 'Upload'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditTemplateModal({ template, onClose, onUpdated }) {
  const [name, setName] = useState(template.name);
  const [description, setDescription] = useState(template.description || '');
  const [isActive, setIsActive] = useState(template.isActive);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updatePlatformTemplate(template.id, {
        name,
        description: description || null,
        is_active: isActive,
      });
      toast.success('Template updated');
      onUpdated();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update template');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl">
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Edit Template</h3>
              <button type="button" onClick={onClose} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Name</label>
                <input
                  type="text" value={name} onChange={(e) => setName(e.target.value)}
                  required maxLength={255}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Description</label>
                <textarea
                  value={description} onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Current File</label>
                <div className="mt-1 flex items-center gap-2 text-sm text-gray-600">
                  <FileText size={14} className="text-gray-400" />
                  {template.fileName}
                </div>
              </div>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300 text-primary-600"
                />
                <span className="text-sm text-gray-700">Active (visible to organizations)</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
            <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={loading || !name.trim()}>
              {loading ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
