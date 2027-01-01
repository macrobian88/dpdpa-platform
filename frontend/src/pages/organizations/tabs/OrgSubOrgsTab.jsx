import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { listOrganizations } from '../../../api/organizations.js';
import { useAuth } from '../../../hooks/useAuth.js';
import Button from '../../../components/Button.jsx';
import Pagination from '../../../components/Pagination.jsx';

const STATUS_COLORS = {
  active: 'bg-green-100 text-green-800',
  suspended: 'bg-red-100 text-red-800',
  inactive: 'bg-gray-100 text-gray-600',
};

/**
 * @param {{ orgId: string }} props
 */
export default function OrgSubOrgsTab({ orgId }) {
  const { user } = useAuth();
  const [subOrgs, setSubOrgs] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await listOrganizations({ parent_id: orgId, page, limit: 20 });
      setSubOrgs(data.data);
      setMeta(data.meta);
    } catch {
      toast.error('Failed to load sub-organizations');
    } finally {
      setLoading(false);
    }
  }, [orgId, page]);

  useEffect(() => { fetch(); }, [fetch]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-900">Sub-Organizations ({meta.total})</h3>
        {user?.isPlatformAdmin && (
          <Link to={`/organizations/new?parent=${orgId}`}>
            <Button size="sm"><Plus size={14} className="mr-1" /> Add Sub-Org</Button>
          </Link>
        )}
      </div>

      {loading ? (
        <div className="py-8 text-center text-gray-400">Loading...</div>
      ) : subOrgs.length === 0 ? (
        <div className="py-8 text-center">
          <Building2 size={32} className="mx-auto text-gray-300" />
          <p className="mt-2 text-sm text-gray-500">No sub-organizations</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase text-gray-500">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Industry</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {subOrgs.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link to={`/organizations/${s.id}`} className="font-medium text-primary-600 hover:underline">{s.name}</Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{s.industry || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[s.status]}`}>{s.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
