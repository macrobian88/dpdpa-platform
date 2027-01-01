import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, LogOut, ExternalLink } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { listNotifications, markNotificationRead, getUnreadCount } from '../api/notifications.js';

const TYPE_LABELS = {
  query_raised: 'New Query',
  sla_escalation: 'SLA Escalation',
  query_response: 'Response',
  query_closed: 'Closed',
};

/**
 * Top header bar showing user info, notifications bell with dropdown, and logout.
 * @returns {JSX.Element}
 */
export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef(null);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await getUnreadCount();
      setUnreadCount(res.data.data?.count || 0);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30_000);
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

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
        const res = await listNotifications({ limit: 8, isRead: false });
        setNotifications(res.data.data || []);
      } catch { /* ignore */ }
      setLoading(false);
    }
  };

  const handleNotificationClick = async (n) => {
    if (!n.isRead) {
      try {
        await markNotificationRead(n.id);
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch { /* ignore */ }
    }
    setShowDropdown(false);
    if (n.referenceType === 'query' && n.referenceId) {
      navigate(`/queries/${n.referenceId}`);
    }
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
      <div />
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

              <div className="max-h-80 overflow-y-auto">
                {loading ? (
                  <div className="py-6 text-center text-sm text-gray-400">Loading...</div>
                ) : notifications.length === 0 ? (
                  <div className="py-6 text-center text-sm text-gray-400">No unread notifications</div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleNotificationClick(n)}
                      className="flex cursor-pointer items-start gap-2.5 border-b border-gray-50 px-4 py-3 transition-colors hover:bg-gray-50 last:border-0"
                    >
                      <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-500" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-medium uppercase text-gray-400">{TYPE_LABELS[n.type] || n.type}</span>
                        </div>
                        <p className="text-sm font-medium text-gray-900 line-clamp-1">{n.title}</p>
                        <p className="text-xs text-gray-500 line-clamp-1">{n.message}</p>
                        <p className="mt-0.5 text-[10px] text-gray-400">{new Date(n.createdAt).toLocaleString()}</p>
                      </div>
                    </div>
                  ))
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
