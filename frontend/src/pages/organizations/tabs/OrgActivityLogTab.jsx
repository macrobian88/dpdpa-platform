import { useState, useEffect, useCallback } from 'react';
import { Loader2, Clock, User, Activity } from 'lucide-react';
import { listActivityLogs } from '../../../api/activityLogs.js';

/**
 * Organization-scoped activity log tab — shows recent activity for this org.
 * @param {{ orgId: string }} props
 */
export default function OrgActivityLogTab({ orgId }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await listActivityLogs({ org_id: orgId, page, limit: 20 });
      setLogs(data.data || []);
      setMeta(data.meta || { total: 0, totalPages: 1 });
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [orgId, page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  if (loading && logs.length === 0) {
    return (
      <div className="py-12 text-center text-gray-400">
        <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
        Loading activity...
      </div>
    );
  }

  if (!loading && logs.length === 0) {
    return (
      <div className="py-12 text-center">
        <Activity size={40} className="mx-auto text-gray-300" />
        <h3 className="mt-3 text-base font-semibold text-gray-900">No Activity Yet</h3>
        <p className="mt-1 text-sm text-gray-500">Activity logs for this organization will appear here.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-hidden rounded-lg border border-gray-200">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Action</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Entity</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">User</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {logs.map((log) => (
              <tr key={log.id} className="hover:bg-gray-50">
                <td className="whitespace-nowrap px-4 py-3">
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                    {log.action}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-700">
                  {log.entityType}{log.entityId ? ` #${log.entityId.slice(0, 8)}` : ''}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                  <span className="inline-flex items-center gap-1">
                    <User size={12} /> {log.userId?.slice(0, 8) || '—'}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} /> {new Date(log.createdAt).toLocaleString()}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-gray-500">
          <span>{meta.total} total entries</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="rounded border px-3 py-1 disabled:opacity-40">
              Previous
            </button>
            <span className="px-2 py-1">Page {page} of {meta.totalPages}</span>
            <button onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))} disabled={page >= meta.totalPages} className="rounded border px-3 py-1 disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
