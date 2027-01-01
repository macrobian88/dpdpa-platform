import { useParams } from 'react-router-dom';
import OrgUsersTab from './OrgUsersTab.jsx';

/**
 * Org-scoped user management page.
 * Reads orgId from route params and renders OrgUsersTab.
 * @returns {JSX.Element}
 */
export default function OrgUsersPage() {
  const { orgId } = useParams();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Organization Users</h1>
        <p className="mt-1 text-sm text-gray-500">Manage users and role assignments for this organization</p>
      </div>
      <OrgUsersTab orgId={orgId} />
    </div>
  );
}
