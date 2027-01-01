import { useState, useEffect, useCallback } from 'react';
import { Search, Plus, Pencil } from 'lucide-react';
import toast from 'react-hot-toast';
import { listOrgUsers } from '../../api/orgUsers.js';
import { useAuth } from '../../hooks/useAuth.js';
import { canAccess } from '../../utils/permissions.js';
import Button from '../../components/Button.jsx';
import Pagination from '../../components/Pagination.jsx';
import InviteOrgUserModal from './InviteOrgUserModal.jsx';
import EditOrgUserModal from './EditOrgUserModal.jsx';

const ROLE_LABELS = {
  org_admin: 'Org Admin',
  assessment_executive: 'Assessment Executive',
  org_executive_rw: 'Org Executive (RW)',
  org_executive_ro: 'Org Executive (RO)',
};

const STATUS_COLORS = {
  active: 'bg-green-100 text-green-700',
  inactive: 'bg-red-100 text-red-700',
  invited: 'bg-amber-100 text-amber-700',
};

/**
 * Org-scoped user management tab.
 * Shows users in the given org. org_admin can invite and edit roles.
 * Filters out platform_admin and assessment_executive from display.
 * @param {{ orgId: string, orgName?: string }} props
 */
export default function OrgUsersTab({ orgId, orgName }) {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [editTarget, setEditTarget] = useState(null);

  const isOrgAdmin = currentUser?.isPlatformAdmin || canAccess(currentUser, orgId, 'users', 'create');

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (search) params.search = search;
      const { data } = await listOrgUsers(orgId, params);
      const visible = (data.data || []).filter(
        (u) => u.role !== 'assessment_executive'
      );
      setUsers(visible);
      setMeta(data.meta || { total: 0, page: 1, totalPages: 1 });
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [orgId, page, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const handleInviteSuccess = () => {
    setShowInvite(false);
    fetchUsers();
  };

  const handleEditSuccess = () => {
    setEditTarget(null);
    fetchUsers();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">
          Users {orgName && <span className="text-sm font-normal text-gray-500">in {orgName}</span>}
        </h3>
        {isOrgAdmin && (
          <Button size="sm" onClick={() => setShowInvite(true)}>
            <Plus size={14} className="mr-1" /> Invite User
          </Button>
        )}
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Search by name or email..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          onBlur={handleSearch}
          className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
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
              {isOrgAdmin && <th className="px-4 py-3" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr><td colSpan={isOrgAdmin ? 6 : 5} className="px-4 py-8 text-center text-gray-400">Loading...</td></tr>
            )}
            {!loading && users.length === 0 && (
              <tr><td colSpan={isOrgAdmin ? 6 : 5} className="px-4 py-8 text-center text-gray-400">No users found</td></tr>
            )}
            {!loading && users.map((u) => {
              const editable = isOrgAdmin && (u.role === 'org_executive_rw' || u.role === 'org_executive_ro');
              return (
                <tr key={u.membershipId} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{u.name || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{u.email}</td>
                  <td className="px-4 py-3 text-gray-600">{u.phone || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{ROLE_LABELS[u.role] || u.role}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[u.status] || 'bg-gray-100 text-gray-600'}`}>
                      {u.status}
                    </span>
                  </td>
                  {isOrgAdmin && (
                    <td className="px-4 py-3 text-right">
                      {editable && (
                        <button
                          onClick={() => setEditTarget(u)}
                          className="text-gray-400 hover:text-primary-600"
                          title="Edit role"
                        >
                          <Pencil size={16} />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={setPage} />
      </div>

      {showInvite && (
        <InviteOrgUserModal orgId={orgId} onClose={() => setShowInvite(false)} onSuccess={handleInviteSuccess} />
      )}
      {editTarget && (
        <EditOrgUserModal orgId={orgId} user={editTarget} onClose={() => setEditTarget(null)} onSuccess={handleEditSuccess} />
      )}
    </div>
  );
}
