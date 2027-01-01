import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import { listActivityLogs, exportActivityLogs } from '../../api/activityLogs.js';
import { listOrganizations } from '../../api/organizations.js';
import {
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  Globe,
  FileText,
  Filter,
  X,
  Activity,
} from 'lucide-react';

const ACTION_TYPES = [
  'create',
  'update',
  'delete',
  'submit',
  'approve',
  'reject',
  'sign_off',
  'delegate',
  'escalate',
  'export',
  'import',
  'suspend',
  'reactivate',
  'login',
  'logout',
];

const ENTITY_TYPES = [
  'audit',
  'audit_response',
  'audit_signoff',
  'query',
  'query_message',
  'organization',
  'user',
  'framework',
  'remediation_item',
  'notification',
  'scheduled_report',
];

/**
 * Activity logs page with table, filters, search, CSV export, and pagination.
 * Platform admins see all logs; org users see org-scoped logs.
 * @returns {JSX.Element}
 */
export default function ActivityLogsPage() {
  const { user } = useAuth();
  const isPlatformAdmin = user?.isPlatformAdmin;
  const primaryMembership = user?.memberships?.[0];

  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [filters, setFilters] = useState({
    action: '',
    entity_type: '',
    user_id: '',
    org_id: '',
    start_date: '',
    end_date: '',
    search: '',
  });
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const [orgs, setOrgs] = useState([]);
  const [orgsLoaded, setOrgsLoaded] = useState(false);

  useEffect(() => {
    if (!isPlatformAdmin || orgsLoaded) return;
    listOrganizations({ limit: 200 })
      .then(({ data }) => {
        const orgList = data?.data || data || [];
        setOrgs(orgList);
        setOrgsLoaded(true);
      })
      .catch(() => setOrgsLoaded(true));
  }, [isPlatformAdmin, orgsLoaded]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (filters.action) params.action = filters.action;
      if (filters.entity_type) params.entity_type = filters.entity_type;
      if (filters.user_id) params.user_id = filters.user_id;
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      if (isPlatformAdmin && filters.org_id) params.org_id = filters.org_id;

      const { data: res } = await listActivityLogs(params);
      setLogs(res.data || []);
      setMeta(res.meta || { total: 0, page: 1, limit: 20, totalPages: 0 });
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [page, filters, isPlatformAdmin]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({ action: '', entity_type: '', user_id: '', org_id: '', start_date: '', end_date: '', search: '' });
    setPage(1);
  };

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = {};
      if (filters.action) params.action = filters.action;
      if (filters.entity_type) params.entity_type = filters.entity_type;
      if (filters.user_id) params.user_id = filters.user_id;
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;
      if (isPlatformAdmin && filters.org_id) params.org_id = filters.org_id;

      const { data } = await exportActivityLogs(params);
      const url = URL.createObjectURL(new Blob([data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `activity-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // silent
    } finally {
      setExporting(false);
    }
  };

  const filteredLogs = filters.search
    ? logs.filter((log) => {
        const needle = filters.search.toLowerCase();
        const detailStr = typeof log.details === 'object' ? JSON.stringify(log.details) : String(log.details || '');
        return (
          detailStr.toLowerCase().includes(needle) ||
          (log.action || '').toLowerCase().includes(needle) ||
          (log.entity_type || '').toLowerCase().includes(needle)
        );
      })
    : logs;

  const formatTimestamp = (ts) => {
    if (!ts) return '—';
    const d = new Date(ts);
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  };

  const formatDetails = (details) => {
    if (!details || (typeof details === 'object' && Object.keys(details).length === 0)) return '—';
    if (typeof details === 'string') return details.length > 80 ? details.slice(0, 80) + '…' : details;
    const entries = Object.entries(details).slice(0, 3);
    return entries.map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ').slice(0, 100) + (Object.keys(details).length > 3 ? '…' : '');
  };

  const buildEntityLink = (log) => {
    const entityType = log.entity_type;
    const entityId = log.entity_id;
    if (!entityId) return null;

    const linkMap = {
      audit: `/audits/${entityId}`,
      query: `/queries/${entityId}`,
      organization: `/organizations/${entityId}`,
      user: `/users/${entityId}`,
      framework: `/frameworks/${entityId}`,
    };
    return linkMap[entityType] || null;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Activity className="h-6 w-6 text-indigo-600" />
            Activity Logs
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {isPlatformAdmin ? 'Platform-wide audit trail and activity history' : 'Organization activity history'}
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      {/* Search + Filter toggle */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search in details, action, entity type…"
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium shadow-sm ${
            activeFilterCount > 0
              ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          <Filter className="h-4 w-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-xs text-white">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-medium text-gray-700">Filters</h3>
            {activeFilterCount > 0 && (
              <button
                onClick={clearFilters}
                className="text-xs text-indigo-600 hover:text-indigo-800"
              >
                Clear all
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {/* Action filter */}
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Action</label>
              <select
                value={filters.action}
                onChange={(e) => handleFilterChange('action', e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All actions</option>
                {ACTION_TYPES.map((a) => (
                  <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>

            {/* Entity type filter */}
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Entity Type</label>
              <select
                value={filters.entity_type}
                onChange={(e) => handleFilterChange('entity_type', e.target.value)}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">All types</option>
                {ENTITY_TYPES.map((t) => (
                  <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                ))}
              </select>
            </div>

            {/* Org filter (platform_admin only) */}
            {isPlatformAdmin && (
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-600">Organization</label>
                <select
                  value={filters.org_id}
                  onChange={(e) => handleFilterChange('org_id', e.target.value)}
                  className="w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">All organizations</option>
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>{o.name || o.id}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Date range */}
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Start Date</label>
              <input
                type="date"
                value={filters.start_date}
                onChange={(e) => handleFilterChange('start_date', e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">End Date</label>
              <input
                type="date"
                value={filters.end_date}
                onChange={(e) => handleFilterChange('end_date', e.target.value)}
                className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Timestamp</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">User</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Action</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Entity Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Entity</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Details</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-sm text-gray-500">
                    <div className="flex items-center justify-center gap-2">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
                      Loading activity logs…
                    </div>
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center">
                    <FileText className="mx-auto h-10 w-10 text-gray-300" />
                    <p className="mt-2 text-sm text-gray-500">No activity logs found</p>
                    {activeFilterCount > 0 && (
                      <button
                        onClick={clearFilters}
                        className="mt-2 text-sm text-indigo-600 hover:text-indigo-800"
                      >
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const link = buildEntityLink(log);
                  return (
                    <tr key={log.id} className="hover:bg-gray-50">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatTimestamp(log.created_at)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3.5 w-3.5 text-gray-400" />
                          {log.user_email || log.user_name || log.user_id?.slice(0, 8) || '—'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <ActionBadge action={log.action} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600">
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-3.5 w-3.5 text-gray-400" />
                          {(log.entity_type || '').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm">
                        {link ? (
                          <a
                            href={link}
                            className="text-indigo-600 hover:text-indigo-800 hover:underline"
                          >
                            {log.entity_id?.slice(0, 8)}…
                          </a>
                        ) : (
                          <span className="text-gray-500">{log.entity_id?.slice(0, 8) || '—'}…</span>
                        )}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-xs text-gray-500" title={JSON.stringify(log.details)}>
                        {formatDetails(log.details)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-400 font-mono">
                        {log.ip_address || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-3">
            <p className="text-sm text-gray-600">
              Showing <span className="font-medium">{(meta.page - 1) * meta.limit + 1}</span>–
              <span className="font-medium">{Math.min(meta.page * meta.limit, meta.total)}</span> of{' '}
              <span className="font-medium">{meta.total}</span>
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={meta.page <= 1}
                className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="text-sm text-gray-600">
                Page {meta.page} of {meta.totalPages}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                disabled={meta.page >= meta.totalPages}
                className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Color-coded badge for action types.
 * @param {{ action: string }} props
 */
function ActionBadge({ action }) {
  const colorMap = {
    create: 'bg-green-100 text-green-700',
    update: 'bg-blue-100 text-blue-700',
    delete: 'bg-red-100 text-red-700',
    submit: 'bg-purple-100 text-purple-700',
    approve: 'bg-emerald-100 text-emerald-700',
    reject: 'bg-orange-100 text-orange-700',
    sign_off: 'bg-teal-100 text-teal-700',
    delegate: 'bg-cyan-100 text-cyan-700',
    escalate: 'bg-amber-100 text-amber-700',
    export: 'bg-slate-100 text-slate-700',
    import: 'bg-indigo-100 text-indigo-700',
    suspend: 'bg-red-100 text-red-600',
    reactivate: 'bg-green-100 text-green-600',
    login: 'bg-sky-100 text-sky-700',
    logout: 'bg-gray-100 text-gray-700',
  };

  const colors = colorMap[action] || 'bg-gray-100 text-gray-700';

  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors}`}>
      {(action || '').replace(/_/g, ' ')}
    </span>
  );
}
