import { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import toast from 'react-hot-toast';
import { revokeSession } from '../api/auth.js';
import Button from './Button.jsx';

/**
 * Formats a timestamp to relative time.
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
 * Modal shown when login is rejected due to max concurrent sessions.
 * Lists active sessions with option to close the oldest and retry login.
 * @param {{ sessions: Array, onRetry: () => void, onCancel: () => void }} props
 */
export default function SessionLimitModal({ sessions, onRetry, onCancel }) {
  const [closing, setClosing] = useState(false);

  const handleForceClose = async () => {
    if (!sessions.length) return;
    setClosing(true);

    const oldest = [...sessions].sort(
      (a, b) => new Date(a.last_active_at) - new Date(b.last_active_at)
    )[0];

    try {
      await revokeSession(oldest.id);
      toast.success('Oldest session closed');
      onRetry();
    } catch {
      toast.error('Failed to close session');
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl">
        <div className="border-b border-gray-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">
            Maximum sessions reached
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            You have reached the maximum number of concurrent sessions.
            Close an existing session to continue.
          </p>
        </div>

        <div className="max-h-64 overflow-y-auto px-6 py-3">
          <ul className="divide-y divide-gray-100">
            {sessions.map((session) => {
              const info = session.device_info || {};
              const isMobile = info.device_type === 'mobile';
              return (
                <li key={session.id} className="flex items-center gap-3 py-3">
                  {isMobile
                    ? <Smartphone size={18} className="shrink-0 text-gray-400" />
                    : <Monitor size={18} className="shrink-0 text-gray-400" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {info.os || 'Unknown'} &middot; {session.ip_address || '—'}
                    </p>
                    <p className="text-xs text-gray-500">
                      Last active {relativeTime(session.last_active_at)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={onCancel} disabled={closing}>
            Cancel
          </Button>
          <Button onClick={handleForceClose} disabled={closing}>
            {closing ? 'Closing...' : 'Close oldest session & retry'}
          </Button>
        </div>
      </div>
    </div>
  );
}
