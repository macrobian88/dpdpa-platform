import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { getUser } from '../../api/users.js';
import ProfileTab from './tabs/ProfileTab.jsx';
import OrgAssignmentsTab from './tabs/OrgAssignmentsTab.jsx';
import SessionsTab from './tabs/SessionsTab.jsx';
import IpWhitelistTab from './tabs/IpWhitelistTab.jsx';
import AuthEventsTab from './tabs/AuthEventsTab.jsx';

const TABS = [
  { key: 'profile', label: 'Profile' },
  { key: 'orgs', label: 'Org Assignments' },
  { key: 'sessions', label: 'Active Sessions' },
  { key: 'ip-whitelist', label: 'IP Whitelist' },
  { key: 'auth-events', label: 'Auth Events' },
];

/**
 * Platform admin user detail page with tabbed interface.
 * @returns {JSX.Element}
 */
export default function UserDetailPage() {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('profile');

  const fetchUser = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getUser(id);
      setUser(data.data);
    } catch {
      toast.error('Failed to load user');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  if (loading) {
    return <div className="py-8 text-center text-gray-400">Loading user...</div>;
  }

  if (!user) {
    return <div className="py-8 text-center text-gray-400">User not found</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link to="/users" className="text-gray-400 hover:text-gray-600">
          <ArrowLeft size={20} />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{user.name || user.email}</h1>
          <p className="text-sm text-gray-500">{user.email}</p>
        </div>
      </div>

      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`border-b-2 px-1 py-3 text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? 'border-primary-600 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div>
        {activeTab === 'profile' && <ProfileTab user={user} onUpdate={fetchUser} />}
        {activeTab === 'orgs' && <OrgAssignmentsTab userId={id} />}
        {activeTab === 'sessions' && <SessionsTab userId={id} />}
        {activeTab === 'ip-whitelist' && <IpWhitelistTab userId={id} />}
        {activeTab === 'auth-events' && <AuthEventsTab userId={id} />}
      </div>
    </div>
  );
}
