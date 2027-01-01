import { Bell, LogOut } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { ROLE_LABELS } from '../utils/constants.js';

/**
 * Top header bar showing user info, notifications bell, and logout.
 * @returns {JSX.Element}
 */
export default function Header() {
  const { user, logout } = useAuth();

  return (
    <header className="flex h-16 items-center justify-between border-b border-gray-200 bg-white px-6">
      <div />
      <div className="flex items-center gap-4">
        <button className="relative text-gray-500 hover:text-gray-700" aria-label="Notifications">
          <Bell size={20} />
        </button>
        <div className="text-right">
          <p className="text-sm font-medium text-gray-700">{user?.name || user?.email}</p>
          <p className="text-xs text-gray-500">{ROLE_LABELS[user?.role] || user?.role}</p>
        </div>
        <button onClick={logout} className="text-gray-500 hover:text-red-600" aria-label="Logout">
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
