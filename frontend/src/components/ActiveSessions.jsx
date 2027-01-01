import { useState, useEffect, useCallback } from 'react';
import { Monitor, Smartphone, Trash2, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import { listSessions, revokeSession, revokeAllSessions } from '../api/auth.js';
import Button from './Button.jsx';

/**
 * Formats a timestamp to relative time (e.g. "2 min ago", "3 hours ago").
 * @param {string} isoDate
 * @returns {string}
 */
function relativeTime(isoDate) {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

/**
 * Active sessions management panel for /settings/profile.
 * Shows a table of sessions with revoke actions.
 * @returns {JSX.Element}
 */
export default function ActiveSessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmAll, setConfirmAll] = useState(false);

  const fetchSessions = useCallback(async () => {
    try {
      const { data } = await listSessions();
      setSessions(data.data);
    } catch {
      toast.error('Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleRevoke = async (sessionId) => {
    try {
      await revokeSession(sessionId);
      toast.success('Session revoked');
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch {
      toast.error('Failed to revoke session');
    }
  };

  const handleRevokeAll = async () => {
    try {
      await revokeAllSessions();
      toast.success('All other sessions revoked');
      setConfirmAll(false);
      fetchSessions();
    } catch {
      toast.error('Failed to revoke sessions');
    }
  };

  if (loading) {
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <p className="text-sm text-gray-500">Loading sessions...</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
        <h3 className="text-base font-semibold text-gray-900">Active Sessions</h3>
        {sessions.length > 1 && (
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirmAll(true)}
          >
            <LogOut size={14} className="mr-1" />
            Logout All Other Sessions
          </Button>
        )}
      </div>

      {confirmAll && (
        <div className="border-b border-amber-200 bg-amber-50 px-6 py-3">
          <p className="text-sm text-amber-800">
            This will end all your other active sessions. Continue?
          </p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="danger" onClick={handleRevokeAll}>
              Yes, logout all
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setConfirmAll(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-500">
              <th className="px-6 py-3">Device</th>
              <th className="px-6 py-3">IP Address</th>
              <th className="px-6 py-3">Last Active</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sessions.map((session, idx) => {
              const info = session.device_info || {};
              const isMobile = info.device_type === 'mobile';
              const isFirst = idx === 0;

              return (
                <tr key={session.id} className={isFirst ? 'bg-primary-50' : ''}>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-2">
                      {isMobile
                        ? <Smartphone size={16} className="text-gray-400" />
                        : <Monitor size={16} className="text-gray-400" />}
                      <div>
                        <p className="font-medium text-gray-900">
                          {info.os || 'Unknown OS'}
                          {isFirst && (
                            <span className="ml-2 inline-block rounded bg-primary-100 px-1.5 py-0.5 text-xs font-medium text-primary-700">
                              This device
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-gray-500">{info.browser?.slice(0, 60) || 'Unknown browser'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-3 text-gray-600">{session.ip_address || '—'}</td>
                  <td className="px-6 py-3 text-gray-600">{relativeTime(session.last_active_at)}</td>
                  <td className="px-6 py-3">
                    <span className="inline-block rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                      Active
                    </span>
                  </td>
                  <td className="px-6 py-3">
                    {!isFirst && (
                      <button
                        onClick={() => handleRevoke(session.id)}
                        className="text-gray-400 hover:text-red-600"
                        title="Revoke session"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {sessions.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                  No active sessions
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
