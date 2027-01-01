import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { listNotifications, markNotificationRead, markAllRead } from '../../api/notifications.js';
import Button from '../../components/Button.jsx';

const TYPE_LABELS = {
  query_raised: 'New Query',
  sla_escalation: 'SLA Escalation',
  query_response: 'Query Response',
  query_closed: 'Query Closed',
};

/**
 * Full notifications list page with filters and mark-all-as-read.
 * @returns {JSX.Element}
 */
export default function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [filterRead, setFilterRead] = useState('');
  const [page, setPage] = useState(1);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 25 };
      if (filterRead === 'unread') params.isRead = false;
      if (filterRead === 'read') params.isRead = true;
      const res = await listNotifications(params);
      setNotifications(res.data.data || []);
      setMeta(res.data.meta || {});
    } catch { /* ignore */ }
    setLoading(false);
  }, [page, filterRead]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await markAllRead();
      toast.success('All notifications marked as read');
      fetchNotifications();
    } catch {
      toast.error('Failed to mark all as read');
    }
  };

  const handleClick = async (n) => {
    if (!n.isRead) {
      try {
        await markNotificationRead(n.id);
      } catch { /* ignore */ }
    }
    if (n.referenceType === 'query' && n.referenceId) {
      navigate(`/queries/${n.referenceId}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="mt-1 text-sm text-gray-500">Stay updated on queries, escalations, and activity</p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
          <CheckCheck size={14} className="mr-1" /> Mark All Read
        </Button>
      </div>

      {/* Filter */}
      <div className="flex gap-3">
        <select value={filterRead} onChange={(e) => { setFilterRead(e.target.value); setPage(1); }} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
          <option value="">All</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </select>
      </div>

      {/* Notification list */}
      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading...</div>
      ) : notifications.length === 0 ? (
        <div className="py-12 text-center text-gray-400">
          <Bell size={48} className="mx-auto mb-3 text-gray-300" />
          <p>No notifications</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => handleClick(n)}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-gray-50 ${n.isRead ? 'border-gray-200 bg-white' : 'border-primary-200 bg-primary-50'}`}
            >
              <div className={`mt-1 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-primary-500'}`} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium uppercase text-gray-400">{TYPE_LABELS[n.type] || n.type}</span>
                  <span className="text-xs text-gray-400">{new Date(n.createdAt).toLocaleString()}</span>
                </div>
                <p className="mt-0.5 text-sm font-medium text-gray-900">{n.title}</p>
                <p className="mt-0.5 text-sm text-gray-600">{n.message}</p>
              </div>
              {n.referenceId && <ExternalLink size={14} className="mt-1 shrink-0 text-gray-400" />}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-gray-500">Page {meta.page} of {meta.totalPages}</p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="secondary" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
