import { useState, useEffect, useCallback } from 'react';
import { Monitor, Smartphone, Trash2, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import { getUserSessions, forceLogoutSession, forceLogoutAll } from '../../../api/users.js';
import Button from '../../../components/Button.jsx';
import ConfirmModal from '../../../components/ConfirmModal.jsx';

/**
 * @param {Date|string} date
 * @returns {string}
 */
function relativeTime(date) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/**
 * Active sessions tab with force-logout controls.
 * @param {{ userId: string }} props
 */
export default function SessionsTab({ userId }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [logoutTarget, setLogoutTarget] = useState(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogoutAll, setShowLogoutAll] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getUserSessions(userId);
      setSessions(data.data || []);
    } catch {
      toast.error('Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleLogout = async () => {
    if (!logoutTarget) return;
    setLoggingOut(true);
    try {
      await forceLogoutSession(userId, logoutTarget.id);
      toast.success('Session terminated');
      setLogoutTarget(null);
      fetchSessions();
    } catch {
      toast.error('Failed to terminate session');
    } finally {
      setLoggingOut(false);
    }
  };

  const handleLogoutAll = async () => {
    setLoggingOutAll(true);
    try {
      await forceLogoutAll(userId);
      toast.success('All sessions terminated');
      setShowLogoutAll(false);
      fetchSessions();
    } catch {
      toast.error('Failed to terminate sessions');
    } finally {
      setLoggingOutAll(false);
    }
  };

  if (loading) return <div className="py-6 text-center text-gray-400">Loading...</div>;

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-gray-700">{sessions.length} active session(s)</h3>
          {sessions.length > 0 && (
            <Button variant="danger" size="sm" onClick={() => setShowLogoutAll(true)}>
              <LogOut size={14} className="mr-1" /> Force Logout All
            </Button>
          )}
        </div>

        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-500">
                <th className="px-4 py-3">Device</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Last Active</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sessions.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-400">No active sessions</td></tr>
              )}
              {sessions.map((s) => {
                const info = s.device_info || {};
                const isDesktop = info.device_type !== 'mobile';
                return (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {isDesktop ? <Monitor size={16} className="text-gray-400" /> : <Smartphone size={16} className="text-gray-400" />}
                        <span className="text-gray-900">{info.os || 'Unknown'}</span>
                        <span className="text-gray-400">{info.browser || ''}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-gray-600">{s.ip_address || '—'}</td>
                    <td className="px-4 py-3 text-gray-600">{relativeTime(s.last_active_at || s.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setLogoutTarget(s)} className="text-gray-400 hover:text-red-600" title="Force logout">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={!!logoutTarget}
        title="Force Logout Session"
        message="Terminate this session? The user will be signed out on that device immediately."
        confirmLabel="Force Logout"
        variant="danger"
        loading={loggingOut}
        onConfirm={handleLogout}
        onCancel={() => setLogoutTarget(null)}
      />

      <ConfirmModal
        open={showLogoutAll}
        title="Force Logout All Sessions"
        message="Terminate all active sessions for this user? They will be signed out everywhere."
        confirmLabel="Logout All"
        variant="danger"
        loading={loggingOutAll}
        onConfirm={handleLogoutAll}
        onCancel={() => setShowLogoutAll(false)}
      />
    </>
  );
}
