import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Building2, Shield, ChevronRight, Eye, Pencil, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { listSubOrgs, getOrganization } from '../../../api/organizations.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { canAccess } from '../../../utils/permissions.js';
import Button from '../../../components/Button.jsx';
import Pagination from '../../../components/Pagination.jsx';
import AddSubOrgModal from '../AddSubOrgModal.jsx';

const MAX_DEPTH = 3;
const STATUS_COLORS = {
  active: 'bg-green-100 text-green-800',
  suspended: 'bg-red-100 text-red-800',
  inactive: 'bg-gray-100 text-gray-600',
};

/**
 * Builds the ancestor breadcrumb chain by walking parentOrgId up.
 * @param {object} org
 * @returns {Promise<Array<{id: string, name: string}>>}
 */
async function buildBreadcrumb(org) {
  const chain = [{ id: org.id, name: org.name }];
  let current = org;

  while (current.parentOrgId) {
    try {
      const { data } = await getOrganization(current.parentOrgId);
      chain.unshift({ id: data.data.id, name: data.data.name });
      current = data.data;
    } catch {
      break;
    }
  }

  return chain;
}

/**
 * Sub-organizations tab with full table, breadcrumb, add modal, depth handling.
 * @param {{ org: object }} props
 */
export default function OrgSubOrgsTab({ org }) {
  const { user } = useAuth();
  const [subOrgs, setSubOrgs] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [breadcrumb, setBreadcrumb] = useState([]);
  const [depth, setDepth] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);

  const canAdd = user?.isPlatformAdmin || canAccess(user, org.id, 'organizations', 'manage');
  const atMaxDepth = depth >= MAX_DEPTH;

  useEffect(() => {
    buildBreadcrumb(org).then((chain) => {
      setBreadcrumb(chain);
      setDepth(chain.length);
    });
  }, [org]);

  const fetchSubOrgs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20, depth: 1 };
      if (appliedSearch) params.search = appliedSearch;
      const { data } = await listSubOrgs(org.id, params);
      setSubOrgs(data.data);
      setMeta(data.meta);
    } catch {
      toast.error('Failed to load sub-organizations');
    } finally {
      setLoading(false);
    }
  }, [org.id, page, appliedSearch]);

  useEffect(() => { fetchSubOrgs(); }, [fetchSubOrgs]);

  const handleSearch = () => {
    setAppliedSearch(search.trim());
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Breadcrumb trail */}
      {breadcrumb.length > 1 && (
        <nav className="flex items-center gap-1 text-sm text-gray-500">
          {breadcrumb.map((crumb, i) => (
            <span key={crumb.id} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={14} className="text-gray-400" />}
              {i < breadcrumb.length - 1 ? (
                <Link to={`/organizations/${crumb.id}`} className="text-primary-600 hover:underline">{crumb.name}</Link>
              ) : (
                <span className="font-medium text-gray-900">{crumb.name}</span>
              )}
            </span>
          ))}
          <span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500">
            Depth {depth} of {MAX_DEPTH}
          </span>
        </nav>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-900">
          Sub-Organizations ({meta.total})
        </h3>
        {canAdd && (
          atMaxDepth ? (
            <span className="text-xs text-gray-400">Max nesting depth reached</span>
          ) : (
            <Button size="sm" onClick={() => setShowAddModal(true)}>
              <Plus size={14} className="mr-1" /> Add Sub-Org
            </Button>
          )
        )}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search sub-organizations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          onBlur={handleSearch}
          className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-8 text-center text-gray-400">Loading...</div>
      ) : subOrgs.length === 0 ? (
        <div className="py-8 text-center">
          <Building2 size={32} className="mx-auto text-gray-300" />
          <p className="mt-2 text-sm text-gray-500">
            {appliedSearch ? 'No matching sub-organizations' : 'No sub-organizations yet'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase text-gray-500">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Industry</th>
                <th className="px-4 py-3 text-center">SDF</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Users</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {subOrgs.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link to={`/organizations/${s.id}`} className="font-medium text-primary-600 hover:underline">
                      {s.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{s.industry || '—'}</td>
                  <td className="px-4 py-3 text-center">
                    {s.isSdf && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        <Shield size={10} /> SDF
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[s.status] || ''}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center text-gray-600">{s.userCount ?? '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link to={`/organizations/${s.id}`} title="View"
                        className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                        <Eye size={16} />
                      </Link>
                      {canAdd && (
                        <Link to={`/organizations/${s.id}`} title="Edit"
                          className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                          <Pencil size={16} />
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
        </div>
      )}

      {/* Add sub-org modal */}
      <AddSubOrgModal
        open={showAddModal}
        parentOrg={org}
        onClose={() => setShowAddModal(false)}
        onCreated={fetchSubOrgs}
      />
    </div>
  );
}
