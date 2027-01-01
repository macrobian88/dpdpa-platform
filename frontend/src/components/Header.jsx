import { useNavigate } from 'react-router-dom';
import { Bell, LogOut } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';

/**
 * Top header bar showing user info, notifications bell, and logout.
 * @returns {JSX.Element}
 */
export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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
        <button className="relative text-gray-500 hover:text-gray-700" aria-label="Notifications">
          <Bell size={20} />
        </button>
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
