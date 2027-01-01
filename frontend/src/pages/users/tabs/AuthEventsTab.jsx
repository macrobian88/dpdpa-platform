import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { getUserAuthEvents } from '../../../api/users.js';
import Pagination from '../../../components/Pagination.jsx';

const EVENT_LABELS = {
  otp_requested: { label: 'OTP Requested', color: 'bg-blue-100 text-blue-700' },
  otp_verified: { label: 'OTP Verified', color: 'bg-green-100 text-green-700' },
  login_success: { label: 'Login', color: 'bg-green-100 text-green-700' },
  login_failed: { label: 'Login Failed', color: 'bg-red-100 text-red-700' },
  otp_brute_force: { label: 'Brute Force', color: 'bg-red-100 text-red-700' },
  account_locked: { label: 'Account Locked', color: 'bg-red-100 text-red-700' },
  logout: { label: 'Logout', color: 'bg-gray-100 text-gray-700' },
  session_expired: { label: 'Session Expired', color: 'bg-amber-100 text-amber-700' },
  force_logout_all: { label: 'Force Logout All', color: 'bg-red-100 text-red-700' },
};

const EVENT_TYPES = [
  { value: '', label: 'All Events' },
  ...Object.entries(EVENT_LABELS).map(([value, { label }]) => ({ value, label })),
];

/**
 * Auth events history tab.
 * @param {{ userId: string }} props
 */
export default function AuthEventsTab({ userId }) {
  const [events, setEvents] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState('');

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 25 };
      if (eventType) params.eventType = eventType;
      const { data } = await getUserAuthEvents(userId, params);
      setEvents(data.data || []);
      setMeta(data.meta || { total: 0, page: 1, totalPages: 1 });
    } catch {
      toast.error('Failed to load auth events');
    } finally {
      setLoading(false);
    }
  }, [userId, page, eventType]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <select
          value={eventType}
          onChange={(e) => { setEventType(e.target.value); setPage(1); }}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          {EVENT_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-500">
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Email / Phone</th>
              <th className="px-4 py-3">IP Address</th>
              <th className="px-4 py-3">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">Loading...</td></tr>
            )}
            {!loading && events.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400">No auth events</td></tr>
            )}
            {!loading && events.map((evt) => {
              const cfg = EVENT_LABELS[evt.event_type] || { label: evt.event_type, color: 'bg-gray-100 text-gray-600' };
              return (
                <tr key={evt.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cfg.color}`}>
                      {cfg.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{evt.email_or_phone || '—'}</td>
                  <td className="px-4 py-3 font-mono text-gray-600">{evt.ip_address || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{new Date(evt.created_at).toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
      </div>
    </div>
  );
}
