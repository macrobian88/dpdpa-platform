import { Link } from 'react-router-dom';
import { Settings, FileText, Bell, User, Calendar, Shield, Palette } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';

const SETTINGS_CARDS = [
  {
    title: 'Platform Settings',
    description: 'Global platform configuration and system preferences.',
    icon: Settings,
    path: '/settings/platform',
    adminOnly: true,
    color: 'bg-slate-50 text-slate-700',
  },
  {
    title: 'Query Templates',
    description: 'Manage query templates for auditors and respondents.',
    icon: FileText,
    path: '/settings/query-templates',
    adminOnly: true,
    color: 'bg-blue-50 text-blue-700',
  },
  {
    title: 'Evidence Templates',
    description: 'Configure evidence templates for compliance controls.',
    icon: Shield,
    path: '/settings/evidence-templates',
    adminOnly: true,
    color: 'bg-green-50 text-green-700',
  },
  {
    title: 'Scheduled Reports',
    description: 'Set up automated compliance report delivery.',
    icon: Calendar,
    path: '/settings/scheduled-reports',
    adminOnly: true,
    color: 'bg-purple-50 text-purple-700',
  },
  {
    title: 'Notification Preferences',
    description: 'Customize your notification channels and frequency.',
    icon: Bell,
    path: '/settings/notifications',
    color: 'bg-amber-50 text-amber-700',
  },
  {
    title: 'Profile',
    description: 'Manage your account details and active sessions.',
    icon: User,
    path: '/settings/profile',
    color: 'bg-cyan-50 text-cyan-700',
  },
];

export default function SettingsPage() {
  const { user } = useAuth();

  const visibleCards = SETTINGS_CARDS.filter(
    (c) => !c.adminOnly || user?.isPlatformAdmin
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Platform configuration and preferences</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visibleCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.path}
              to={card.path}
              className="group rounded-lg border border-gray-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className={`mb-4 inline-flex rounded-lg p-3 ${card.color}`}>
                <Icon size={24} />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 group-hover:text-primary-600">
                {card.title}
              </h3>
              <p className="mt-1 text-sm text-gray-500">{card.description}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
