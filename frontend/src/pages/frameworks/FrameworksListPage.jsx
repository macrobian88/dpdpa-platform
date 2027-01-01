import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Copy, Send, Archive, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import { listFrameworks, cloneFramework, publishFramework, archiveFramework } from '../../api/frameworks.js';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../../components/Button.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';

const STATUS_COLORS = {
  draft: 'bg-yellow-100 text-yellow-800',
  published: 'bg-green-100 text-green-800',
  archived: 'bg-gray-100 text-gray-600',
};

/**
 * @returns {JSX.Element}
 */
export default function FrameworksListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const isPlatformAdmin = user?.isPlatformAdmin;

  const [frameworks, setFrameworks] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [actionModal, setActionModal] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const page = parseInt(searchParams.get('page'), 10) || 1;
  const status = searchParams.get('status') || '';

  const fetchFrameworks = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (status) params.status = status;
      const { data } = await listFrameworks(params);
      setFrameworks(data.data);
      setMeta(data.meta);
    } catch {
      toast.error('Failed to load frameworks');
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => { fetchFrameworks(); }, [fetchFrameworks]);

  const handleClone = async (fw) => {
    const version = prompt('New version label:', fw.version ? `${fw.version.split('.')[0]}.${parseInt(fw.version.split('.')[1] || '0', 10) + 1}` : '2.0');
    if (!version) return;
    try {
      const { data } = await cloneFramework(fw.id, { version });
      toast.success(`Cloned as v${version}`);
      navigate(`/frameworks/${data.data.id}`);
    } catch {
      toast.error('Failed to clone framework');
    }
  };

  const handlePublish = async () => {
    if (!actionModal) return;
    setActionLoading(true);
    try {
      await publishFramework(actionModal.id);
      toast.success('Framework published');
      setActionModal(null);
      fetchFrameworks();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to publish');
    } finally {
      setActionLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!actionModal) return;
    setActionLoading(true);
    try {
      await archiveFramework(actionModal.id);
      toast.success('Framework archived');
      setActionModal(null);
      fetchFrameworks();
    } catch {
      toast.error('Failed to archive');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Compliance Frameworks</h1>
          <p className="mt-1 text-sm text-gray-500">DPDPA compliance frameworks and controls</p>
        </div>
        {isPlatformAdmin && (
          <Button onClick={() => navigate('/frameworks/new')}>
            <Plus size={16} className="mr-1.5" /> New Framework
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-3">
        <select
          value={status}
          onChange={(e) => {
            const params = new URLSearchParams(searchParams);
            if (e.target.value) params.set('status', e.target.value);
            else params.delete('status');
            params.delete('page');
            setSearchParams(params);
          }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading...</div>
      ) : frameworks.length === 0 ? (
        <div className="py-12 text-center text-gray-400">No frameworks found</div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Version</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Sections</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {frameworks.map((fw) => (
                <tr key={fw.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => navigate(`/frameworks/${fw.id}`)}
                      className="font-medium text-primary-600 hover:underline"
                    >
                      {fw.name}
                    </button>
                    {fw.isDefault && (
                      <span className="ml-2 rounded bg-primary-50 px-1.5 py-0.5 text-xs font-medium text-primary-700">Default</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">v{fw.version}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{fw.type || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[fw.status]}`}>
                      {fw.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{fw.sectionCount ?? 0}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => navigate(`/frameworks/${fw.id}`)}
                        className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                        title="View"
                      >
                        <Eye size={16} />
                      </button>
                      {isPlatformAdmin && (
                        <>
                          <button
                            onClick={() => handleClone(fw)}
                            className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                            title="Clone"
                          >
                            <Copy size={16} />
                          </button>
                          {fw.status === 'draft' && (
                            <button
                              onClick={() => setActionModal({ ...fw, action: 'publish' })}
                              className="rounded p-1.5 text-gray-400 hover:bg-green-50 hover:text-green-600"
                              title="Publish"
                            >
                              <Send size={16} />
                            </button>
                          )}
                          {fw.status !== 'archived' && (
                            <button
                              onClick={() => setActionModal({ ...fw, action: 'archive' })}
                              className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                              title="Archive"
                            >
                              <Archive size={16} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          {Array.from({ length: meta.totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => {
                const params = new URLSearchParams(searchParams);
                params.set('page', String(p));
                setSearchParams(params);
              }}
              className={`rounded px-3 py-1 text-sm ${p === page ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Publish confirm */}
      <ConfirmModal
        open={!!actionModal && actionModal.action === 'publish'}
        title="Publish Framework"
        message={`Publish "${actionModal?.name}" v${actionModal?.version}? Once published it cannot be edited — only cloned.`}
        confirmLabel="Publish"
        variant="primary"
        loading={actionLoading}
        onConfirm={handlePublish}
        onCancel={() => setActionModal(null)}
      />

      {/* Archive confirm */}
      <ConfirmModal
        open={!!actionModal && actionModal.action === 'archive'}
        title="Archive Framework"
        message={`Archive "${actionModal?.name}" v${actionModal?.version}?`}
        confirmLabel="Archive"
        variant="secondary"
        loading={actionLoading}
        onConfirm={handleArchive}
        onCancel={() => setActionModal(null)}
      />
    </div>
  );
}
