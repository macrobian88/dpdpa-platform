import { Link } from 'react-router-dom';
import { BarChart3, GitCompare, CalendarClock } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';

const REPORT_CARDS = [
  {
    title: 'Comparison Reports',
    description: 'Compare compliance across audits or organizations side by side.',
    icon: GitCompare,
    path: '/reports/compare',
    color: 'bg-blue-50 text-blue-700',
  },
  {
    title: 'Scheduled Reports',
    description: 'Configure automated compliance reports delivered on a schedule.',
    icon: CalendarClock,
    path: '/settings/scheduled-reports',
    adminOnly: true,
    color: 'bg-purple-50 text-purple-700',
  },
];

export default function ReportsPage() {
  const { user } = useAuth();

  const visibleCards = REPORT_CARDS.filter(
    (c) => !c.adminOnly || user?.isPlatformAdmin
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="mt-1 text-sm text-gray-500">Generate and export compliance reports</p>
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
