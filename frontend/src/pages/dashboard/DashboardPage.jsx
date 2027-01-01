import { useAuth } from '../../hooks/useAuth.js';
import { ROLE_LABELS } from '../../utils/constants.js';

/**
 * Main dashboard page — overview metrics and quick actions.
 * @returns {JSX.Element}
 */
export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
      <p className="mt-1 text-sm text-gray-500">Welcome back, {user?.name || user?.email} ({ROLE_LABELS[user?.role]})</p>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {['Open Queries', 'Pending Audits', 'SLA Breaches', 'Active Users'].map((label) => (
          <div key={label} className="rounded-lg border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">{label}</p>
            <p className="mt-2 text-3xl font-semibold text-gray-900">—</p>
          </div>
        ))}
      </div>
    </div>
  );
}
