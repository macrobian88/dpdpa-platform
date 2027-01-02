import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Building2, Shield, ClipboardCheck, MessageSquare, BarChart3, Users, ScrollText, Settings } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { getAllAccessibleResources } from '../utils/permissions.js';
import { NAV_ITEMS } from '../utils/constants.js';

const ICON_MAP = { LayoutDashboard, Building2, Shield, ClipboardCheck, MessageSquare, BarChart3, Users, ScrollText, Settings };

/**
 * Sidebar navigation for the dashboard layout.
 * Filters items based on the current user's role permissions.
 * @returns {JSX.Element}
 */
export default function Sidebar() {
  const { user } = useAuth();
  const accessible = user ? getAllAccessibleResources(user) : [];

  const visibleItems = NAV_ITEMS.filter(
    (item) => item.key === 'dashboard' || accessible.includes(item.key)
  );

  return (
    <aside className="flex w-64 flex-col border-r border-gray-200 bg-white">
      <div className="flex h-16 items-center px-6">
        <span className="text-lg font-bold text-primary-600">DPDPA</span>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {visibleItems.map((item) => {
          const Icon = ICON_MAP[item.icon];
          return (
            <NavLink
              key={item.key}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-primary-50 text-primary-700' : 'text-gray-600 hover:bg-gray-100'
                }`
              }
            >
              {Icon && <Icon size={18} />}
              {item.label}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
