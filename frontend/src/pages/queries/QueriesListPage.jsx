import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MessageSquare, AlertTriangle, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios.js';

const STATUS_COLORS = {
  open: 'bg-blue-100 text-blue-800',
  escalated: 'bg-red-100 text-red-800',
  closed: 'bg-gray-100 text-gray-700',
};

const PRIORITY_COLORS = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-green-100 text-green-700',
};

export default function QueriesListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [queries, setQueries] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);

  const page = parseInt(searchParams.get('page'), 10) || 1;
  const status = searchParams.get('status') || '';
  const priority = searchParams.get('priority') || '';

  const fetchQueries = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (status) params.status = status;
      if (priority) params.priority = priority;
      const { data } = await api.get('/queries', { params });
      setQueries(data.data || []);
      setMeta(data.meta || {});
    } catch {
      toast.error('Failed to load queries');
    } finally {
      setLoading(false);
    }
  }, [page, status, priority]);

  useEffect(() => { fetchQueries(); }, [fetchQueries]);

  const updateFilter = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete('page');
    setSearchParams(params);
  };

  const formatDate = (d) => d ? new Date(d).toLocaleDateString() : '—';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Queries</h1>
        <p className="mt-1 text-sm text-gray-500">Data principal requests and grievances across all audits</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <select
          value={status}
          onChange={(e) => updateFilter('status', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Status</option>
          <option value="open">Open</option>
          <option value="escalated">Escalated</option>
          <option value="closed">Closed</option>
        </select>
        <select
          value={priority}
          onChange={(e) => updateFilter('priority', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Priority</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading...</div>
      ) : queries.length === 0 ? (
        <div className="py-12 text-center text-gray-400">
          <MessageSquare size={40} className="mx-auto mb-2 text-gray-300" />
          No queries found
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Subject</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Audit</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Raised By</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Priority</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">SLA Deadline</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {queries.map((q) => (
                <tr key={q.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => navigate(`/queries/${q.id}`)}>
                  <td className="px-4 py-3">
                    <span className="font-medium text-primary-600 hover:underline">{q.subject}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">{q.audit?.title || '—'}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">{q.raisedByUser?.name || q.raisedByUser?.email || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${PRIORITY_COLORS[q.priority] || ''}`}>
                      {q.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[q.status] || ''}`}>
                      {q.status === 'escalated' && <AlertTriangle size={12} />}
                      {q.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {q.slaDeadline ? (
                      <span className={`flex items-center gap-1 ${new Date(q.slaDeadline) < new Date() ? 'text-red-600 font-medium' : ''}`}>
                        <Clock size={14} />
                        {formatDate(q.slaDeadline)}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">{formatDate(q.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
