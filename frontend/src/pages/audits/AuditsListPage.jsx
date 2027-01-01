import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Eye, Users, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import { listAudits } from '../../api/audits.js';
import { listOrganizations } from '../../api/organizations.js';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../../components/Button.jsx';

const STATUS_COLORS = {
  draft: 'bg-gray-100 text-gray-700',
  in_progress: 'bg-blue-100 text-blue-800',
  paused: 'bg-yellow-100 text-yellow-800',
  under_review: 'bg-purple-100 text-purple-800',
  completed: 'bg-green-100 text-green-800',
  closed: 'bg-gray-200 text-gray-600',
};

const STATUS_LABELS = {
  draft: 'Draft',
  in_progress: 'In Progress',
  paused: 'Paused',
  under_review: 'Under Review',
  completed: 'Completed',
  closed: 'Closed',
};

/**
 * @returns {JSX.Element}
 */
export default function AuditsListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const [audits, setAudits] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [orgs, setOrgs] = useState([]);

  const page = parseInt(searchParams.get('page'), 10) || 1;
  const status = searchParams.get('status') || '';
  const orgId = searchParams.get('orgId') || '';

  const canCreate = user?.isPlatformAdmin ||
    user?.memberships?.some((m) => ['org_admin', 'assessment_executive'].includes(m.role));

  useEffect(() => {
    listOrganizations({ limit: 200 })
      .then(({ data }) => setOrgs(data.data || []))
      .catch(() => {});
  }, []);

  const fetchAudits = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (status) params.status = status;
      if (orgId) params.orgId = orgId;
      const { data } = await listAudits(params);
      setAudits(data.data);
      setMeta(data.meta);
    } catch {
      toast.error('Failed to load audits');
    } finally {
      setLoading(false);
    }
  }, [page, status, orgId]);

  useEffect(() => { fetchAudits(); }, [fetchAudits]);

  const updateFilter = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete('page');
    setSearchParams(params);
  };

  const formatDate = (d) => d ? new Date(d).toLocaleDateString() : '—';

  const progressPct = (audit) => {
    const progress = audit.progress || {};
    if (!progress.total) return 0;
    const done = (progress.byStatus?.compliant || 0) +
      (progress.byStatus?.partially_compliant || 0) +
      (progress.byStatus?.non_compliant || 0) +
      (progress.byStatus?.not_applicable || 0);
    return Math.round((done / progress.total) * 100);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Audits</h1>
          <p className="mt-1 text-sm text-gray-500">Compliance audit tracking and evidence</p>
        </div>
        {canCreate && (
          <Button onClick={() => navigate('/audits/new')}>
            <Plus size={16} className="mr-1.5" /> Create Audit
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          value={orgId}
          onChange={(e) => updateFilter('orgId', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Organizations</option>
          {orgs.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => updateFilter('status', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Status</option>
          {Object.entries(STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading...</div>
      ) : audits.length === 0 ? (
        <div className="py-12 text-center text-gray-400">No audits found</div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Title</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Organization</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Framework</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Progress</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Assessors</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Period</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {audits.map((a) => {
                const pct = progressPct(a);
                return (
                  <tr key={a.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <button
                        onClick={() => navigate(`/audits/${a.id}`)}
                        className="font-medium text-primary-600 hover:underline"
                      >
                        {a.title}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {a.organization?.name || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {a.framework?.name || '—'}
                      {a.framework?.version && (
                        <span className="ml-1 text-gray-400">v{a.framework.version}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[a.status]}`}>
                        {STATUS_LABELS[a.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-20 overflow-hidden rounded-full bg-gray-200">
                          <div
                            className="h-full rounded-full bg-primary-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500">{pct}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Users size={14} className="text-gray-400" />
                        <span className="text-sm text-gray-600">{a.assignees?.length || 0}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      <div className="flex items-center gap-1">
                        <Calendar size={14} className="text-gray-400" />
                        {a.auditPeriodStart
                          ? `${formatDate(a.auditPeriodStart)} – ${formatDate(a.auditPeriodEnd)}`
                          : '—'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <button
                          onClick={() => navigate(`/audits/${a.id}`)}
                          className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                          title="Open"
                        >
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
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
    </div>
  );
}
