import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, CheckCheck, ExternalLink, MessageSquare, AlertTriangle,
  ClipboardList, Shield, UserPlus, XCircle, PenLine, Calendar,
  Building2, RotateCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { listNotifications, markNotificationRead, markAllRead } from '../../api/notifications.js';
import { useNotifications } from '../../context/NotificationContext.jsx';
import Button from '../../components/Button.jsx';

const TYPE_META = {
  query_raised: { label: 'New Query', icon: MessageSquare, color: 'text-blue-500' },
  query_response: { label: 'Query Response', icon: MessageSquare, color: 'text-teal-500' },
  query_escalated: { label: 'Escalated', icon: AlertTriangle, color: 'text-red-500' },
  query_closed: { label: 'Query Closed', icon: XCircle, color: 'text-gray-500' },
  sla_escalation: { label: 'SLA Breach', icon: AlertTriangle, color: 'text-red-500' },
  audit_status_changed: { label: 'Audit Update', icon: ClipboardList, color: 'text-purple-500' },
  audit_created: { label: 'Audit Created', icon: ClipboardList, color: 'text-blue-500' },
  sdf_changed: { label: 'SDF Changed', icon: Shield, color: 'text-amber-500' },
  user_invited: { label: 'Invitation', icon: UserPlus, color: 'text-green-500' },
  response_rejected: { label: 'Rejected', icon: XCircle, color: 'text-red-500' },
  signoff_requested: { label: 'Sign-Off', icon: PenLine, color: 'text-indigo-500' },
  recurring_audit_created: { label: 'Scheduled Audit', icon: Calendar, color: 'text-purple-500' },
  org_suspended: { label: 'Org Suspended', icon: Building2, color: 'text-red-500' },
  org_reactivated: { label: 'Org Reactivated', icon: RotateCw, color: 'text-green-500' },
};

const ALL_TYPE_OPTIONS = Object.entries(TYPE_META).map(([key, val]) => ({ value: key, label: val.label }));

function relativeTime(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

function navigateToReference(navigate, n) {
  if (n.referenceType === 'query' && n.referenceId) navigate(`/queries/${n.referenceId}`);
  else if (n.referenceType === 'audit' && n.referenceId) navigate(`/audits`);
  else if (n.referenceType === 'organization' && n.referenceId) navigate(`/organizations/${n.referenceId}`);
}

/**
 * Full notifications list page with type/read filters and mark-all-as-read.
 * @returns {JSX.Element}
 */
export default function NotificationsPage() {
  const navigate = useNavigate();
  const { resetCount, refreshCount } = useNotifications();
  const [notifications, setNotifications] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [filterRead, setFilterRead] = useState('');
  const [filterType, setFilterType] = useState('');
  const [page, setPage] = useState(1);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 25 };
      if (filterRead === 'unread') params.isRead = false;
      if (filterRead === 'read') params.isRead = true;
      if (filterType) params.type = filterType;
      const res = await listNotifications(params);
      setNotifications(res.data.data || []);
      setMeta(res.data.meta || {});
    } catch { /* ignore */ }
    setLoading(false);
  }, [page, filterRead, filterType]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await markAllRead();
      toast.success('All notifications marked as read');
      resetCount();
      fetchNotifications();
    } catch {
      toast.error('Failed to mark all as read');
    }
  };

  const handleClick = async (n) => {
    if (!n.isRead) {
      try {
        await markNotificationRead(n.id);
        refreshCount();
      } catch { /* ignore */ }
    }
    navigateToReference(navigate, n);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="mt-1 text-sm text-gray-500">Stay updated on queries, audits, and system activity</p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
          <CheckCheck size={14} className="mr-1" /> Mark All Read
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select value={filterType} onChange={(e) => { setFilterType(e.target.value); setPage(1); }} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
          <option value="">All Types</option>
          {ALL_TYPE_OPTIONS.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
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
          {notifications.map((n) => {
            const typeMeta = TYPE_META[n.type] || { label: n.type, icon: Bell, color: 'text-gray-400' };
            const Icon = typeMeta.icon;
            return (
              <div
                key={n.id}
                onClick={() => handleClick(n)}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-gray-50 ${n.isRead ? 'border-gray-200 bg-white' : 'border-primary-200 bg-primary-50'}`}
              >
                <Icon size={18} className={`mt-0.5 shrink-0 ${typeMeta.color}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium uppercase text-gray-400">{typeMeta.label}</span>
                    <span className="text-xs text-gray-400">{relativeTime(n.createdAt)}</span>
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-primary-500" />}
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-gray-900">{n.title}</p>
                  <p className="mt-0.5 text-sm text-gray-600">{n.message}</p>
                </div>
                {n.referenceId && <ExternalLink size={14} className="mt-1 shrink-0 text-gray-400" />}
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-gray-500">Page {meta.page} of {meta.totalPages} ({meta.total} total)</p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="secondary" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  );
}
