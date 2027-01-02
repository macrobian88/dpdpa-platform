import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, ClipboardList, ExternalLink } from 'lucide-react';
import { listAudits } from '../../../api/audits.js';

const STATUS_COLORS = {
  draft: 'bg-gray-100 text-gray-700',
  in_progress: 'bg-blue-50 text-blue-700',
  in_review: 'bg-amber-50 text-amber-700',
  completed: 'bg-green-50 text-green-700',
  cancelled: 'bg-red-50 text-red-700',
};

/**
 * Organization audits tab — lists audits scoped to this org.
 * @param {{ orgId: string }} props
 */
export default function OrgAuditsTab({ orgId }) {
  const navigate = useNavigate();
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAudits = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await listAudits({ org_id: orgId });
      setAudits(data.data || []);
    } catch {
      setAudits([]);
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => { fetchAudits(); }, [fetchAudits]);

  if (loading) {
    return (
      <div className="py-12 text-center text-gray-400">
        <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
        Loading audits...
      </div>
    );
  }

  if (audits.length === 0) {
    return (
      <div className="py-12 text-center">
        <ClipboardList size={40} className="mx-auto text-gray-300" />
        <h3 className="mt-3 text-base font-semibold text-gray-900">No Audits</h3>
        <p className="mt-1 text-sm text-gray-500">No audits have been created for this organization yet.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Title</th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Framework</th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
            <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Created</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {audits.map((audit) => (
            <tr key={audit.id} className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm font-medium text-gray-900">{audit.title}</td>
              <td className="px-4 py-3 text-sm text-gray-500">{audit.frameworkName || '—'}</td>
              <td className="whitespace-nowrap px-4 py-3">
                <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[audit.status] || 'bg-gray-100 text-gray-700'}`}>
                  {audit.status?.replace(/_/g, ' ')}
                </span>
              </td>
              <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-500">
                {new Date(audit.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  onClick={() => navigate(`/audits/${audit.id}`)}
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700"
                >
                  Open <ExternalLink size={12} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
