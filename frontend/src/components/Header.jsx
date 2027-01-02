import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell, LogOut, MessageSquare, AlertTriangle, ClipboardList,
  Shield, UserPlus, XCircle, PenLine, Calendar, Building2, RotateCw,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { useBranding } from '../context/BrandingContext.jsx';
import { useNotifications } from '../context/NotificationContext.jsx';
import { listNotifications, markNotificationRead } from '../api/notifications.js';

const TYPE_META = {
  query_raised: { label: 'New Query', icon: MessageSquare, color: 'text-blue-500' },
  query_response: { label: 'Response', icon: MessageSquare, color: 'text-teal-500' },
  query_escalated: { label: 'Escalated', icon: AlertTriangle, color: 'text-red-500' },
  query_closed: { label: 'Closed', icon: XCircle, color: 'text-gray-500' },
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
 * Top header bar with notification bell (uses NotificationContext), user info, and logout.
 * @returns {JSX.Element}
 */
export default function Header() {
  const { user, logout } = useAuth();
  const { branding } = useBranding();
  const { unreadCount, decrementCount } = useNotifications();
  const navigate = useNavigate();
  const [showDropdown, setShowDropdown] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleBellClick = async () => {
    setShowDropdown(!showDropdown);
    if (!showDropdown) {
      setLoading(true);
      try {
        const res = await listNotifications({ limit: 10, isRead: false });
        setNotifications(res.data.data || []);
      } catch { /* ignore */ }
      setLoading(false);
    }
  };

  const handleNotificationClick = async (n) => {
    if (!n.isRead) {
      try {
        await markNotificationRead(n.id);
        decrementCount();
      } catch { /* ignore */ }
    }
    setShowDropdown(false);
    navigateToReference(navigate, n);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const roleLabel = user?.isPlatformAdmin
    ? 'Platform Admin'
    : user?.memberships?.length
      ? `${user.memberships.length} org${user.memberships.length > 1 ? 's' : ''}`
      : '';

  return (
    <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-6">
      <div className="flex items-center gap-2">
        {branding.logoPresignedUrl ? (
          <img src={branding.logoPresignedUrl} alt="Logo" className="h-8 w-auto object-contain" />
        ) : null}
        {branding.displayName && (
          <span className="text-sm font-semibold text-gray-700">{branding.displayName}</span>
        )}
      </div>
      <div className="flex items-center gap-4">
        {/* Notification bell */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={handleBellClick}
            className="relative text-gray-500 hover:text-gray-700"
            aria-label="Notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {showDropdown && (
            <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border border-gray-200 bg-white shadow-lg">
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5">
                <span className="text-sm font-semibold text-gray-700">Notifications</span>
                <button
                  onClick={() => { setShowDropdown(false); navigate('/notifications'); }}
                  className="text-xs font-medium text-primary-600 hover:text-primary-700"
                >
                  View All
                </button>
              </div>

              <div className="max-h-[300px] overflow-y-auto">
                {loading ? (
                  <div className="py-6 text-center text-sm text-gray-400">Loading...</div>
                ) : notifications.length === 0 ? (
                  <div className="py-6 text-center text-sm text-gray-400">No unread notifications</div>
                ) : (
                  notifications.map((n) => {
                    const meta = TYPE_META[n.type] || { label: n.type, icon: Bell, color: 'text-gray-400' };
                    const Icon = meta.icon;
                    return (
                      <div
                        key={n.id}
                        onClick={() => handleNotificationClick(n)}
                        className="flex cursor-pointer items-start gap-2.5 border-b border-gray-50 px-4 py-3 transition-colors hover:bg-gray-50 last:border-0"
                      >
                        <Icon size={16} className={`mt-0.5 shrink-0 ${meta.color}`} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-medium uppercase text-gray-400">{meta.label}</span>
                            <span className="text-[10px] text-gray-400 shrink-0">{relativeTime(n.createdAt)}</span>
                          </div>
                          <p className="text-sm font-medium text-gray-900 line-clamp-1">{n.title}</p>
                          <p className="text-xs text-gray-500 line-clamp-1">{n.message}</p>
                        </div>
                        {!n.isRead && <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-500" />}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="text-right">
          <p className="text-sm font-medium text-gray-700">{user?.name || user?.email}</p>
          {roleLabel && <p className="text-xs text-gray-500">{roleLabel}</p>}
        </div>
        <button
          onClick={handleLogout}
          className="text-gray-500 hover:text-red-600"
          aria-label="Logout"
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
