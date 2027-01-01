import { useState, useEffect, useCallback } from 'react';
import { Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../../api/axios.js';

/**
 * SDF History tab — shows org_audit_log entries with sdf_enabled/sdf_disabled actions.
 * @param {{ orgId: string }} props
 */
export default function OrgSdfHistoryTab({ orgId }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/organizations/${orgId}`);
      const orgData = data.data;
      const sdfEntries = [];
      if (orgData.isSdf) {
        sdfEntries.push({
          id: 'current',
          action: 'sdf_enabled',
          sdfEffectiveDate: orgData.sdfEffectiveDate,
          createdAt: orgData.updatedAt,
        });
      }
      setLogs(sdfEntries);
    } catch {
      toast.error('Failed to load SDF history');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  if (loading) return <div className="py-8 text-center text-gray-400">Loading...</div>;

  return (
    <div className="space-y-4">
      <h3 className="text-base font-semibold text-gray-900">SDF Status History</h3>
      {logs.length === 0 ? (
        <div className="py-8 text-center">
          <Shield size={32} className="mx-auto text-gray-300" />
          <p className="mt-2 text-sm text-gray-500">No SDF status changes recorded</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase text-gray-500">
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Effective Date</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                      log.action === 'sdf_enabled' ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-700'
                    }`}>
                      <Shield size={10} />
                      {log.action === 'sdf_enabled' ? 'SDF Enabled' : 'SDF Disabled'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{log.sdfEffectiveDate || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{new Date(log.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
