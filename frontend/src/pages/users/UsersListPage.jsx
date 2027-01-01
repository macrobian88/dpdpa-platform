import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Plus, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import { listUsers, deactivateUser } from '../../api/users.js';
import Button from '../../components/Button.jsx';
import Pagination from '../../components/Pagination.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';

const ROLE_OPTIONS = [
  { value: '', label: 'All Roles' },
  { value: 'platform_admin', label: 'Platform Admin' },
  { value: 'org_admin', label: 'Org Admin' },
  { value: 'assessment_executive', label: 'Assessment Executive' },
  { value: 'org_executive_rw', label: 'Org Executive (RW)' },
  { value: 'org_executive_ro', label: 'Org Executive (RO)' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'invited', label: 'Invited' },
];

const STATUS_COLORS = {
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-red-100 text-red-700',
  invited: 'bg-amber-100 text-amber-700',
};

/**
 * Platform admin user list page with filters, search, pagination.
 * @returns {JSX.Element}
 */
export default function UsersListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  const page = parseInt(searchParams.get('page') || '1', 10);
  const search = searchParams.get('search') || '';
  const role = searchParams.get('role') || '';
  const status = searchParams.get('status') || '';

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      if (role) params.role = role;
      if (status) params.status = status;
      const { data } = await listUsers(params);
      setUsers(data.data);
      setMeta(data.meta);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [page, search, role, status]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await deactivateUser(deactivateTarget.id);
      toast.success(`${deactivateTarget.name || deactivateTarget.email} deactivated`);
      setDeactivateTarget(null);
      fetchUsers();
    } catch {
      toast.error('Failed to deactivate user');
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Users</h1>
          <p className="mt-1 text-sm text-gray-500">Manage platform users and assignments</p>
        </div>
        <Link to="/users/invite">
          <Button>
            <Plus size={16} className="mr-1" /> Invite User
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or email..."
            defaultValue={search}
            onKeyDown={(e) => e.key === 'Enter' && updateParam('search', e.target.value)}
            onBlur={(e) => updateParam('search', e.target.value)}
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>
        <select
          value={role}
          onChange={(e) => updateParam('role', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select
          value={status}
          onChange={(e) => updateParam('status', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-500">
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Orgs</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">Loading...</td></tr>
            )}
            {!loading && users.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">No users found</td></tr>
            )}
            {!loading && users.map((user) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <Link to={`/users/${user.id}`} className="font-medium text-primary-600 hover:underline">
                    {user.name || '—'}
                  </Link>
                </td>
                <td className="px-4 py-3 text-gray-600">{user.email}</td>
                <td className="px-4 py-3 text-gray-600">{user.phone || '—'}</td>
                <td className="px-4 py-3 text-gray-600">
                  {user.is_platform_admin ? 'Platform Admin' : (user.memberships?.[0]?.role || '—')}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[user.status] || 'bg-gray-100 text-gray-600'}`}>
                    {user.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-600">{user.memberships?.length || 0}</td>
                <td className="px-4 py-3">
                  {user.status === 'active' && (
                    <button
                      onClick={() => setDeactivateTarget(user)}
                      className="text-gray-400 hover:text-red-600"
                      title="Deactivate user"
                    >
                      <UserX size={16} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination
          page={meta.page}
          totalPages={meta.totalPages}
          onPageChange={(p) => updateParam('page', String(p))}
        />
      </div>

      <ConfirmModal
        open={!!deactivateTarget}
        title="Deactivate User"
        message={`Are you sure you want to deactivate ${deactivateTarget?.name || deactivateTarget?.email}? They will lose access immediately and all their sessions will be terminated.`}
        confirmLabel="Deactivate"
        variant="danger"
        loading={deactivating}
        onConfirm={handleDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
}
