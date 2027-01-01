import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { getUserMemberships, addMembership, removeMembership, listOrganizations } from '../../../api/users.js';
import Button from '../../../components/Button.jsx';
import ConfirmModal from '../../../components/ConfirmModal.jsx';

const ROLE_OPTIONS = [
  { value: 'org_admin', label: 'Org Admin' },
  { value: 'assessment_executive', label: 'Assessment Executive' },
  { value: 'org_executive_rw', label: 'Org Executive (RW)' },
  { value: 'org_executive_ro', label: 'Org Executive (RO)' },
];

/**
 * Org assignments tab for user detail page.
 * @param {{ userId: string }} props
 */
export default function OrgAssignmentsTab({ userId }) {
  const [memberships, setMemberships] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newOrgId, setNewOrgId] = useState('');
  const [newRole, setNewRole] = useState('org_executive_ro');
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [membRes, orgRes] = await Promise.all([
        getUserMemberships(userId),
        listOrganizations(),
      ]);
      setMemberships(membRes.data.data || []);
      setOrgs(orgRes.data.data || []);
    } catch {
      toast.error('Failed to load memberships');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAdd = async () => {
    if (!newOrgId) return;
    setAdding(true);
    try {
      await addMembership(userId, { orgId: newOrgId, role: newRole });
      toast.success('Membership added');
      setShowAdd(false);
      setNewOrgId('');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add membership');
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await removeMembership(userId, removeTarget.id);
      toast.success('Membership removed');
      setRemoveTarget(null);
      fetchData();
    } catch {
      toast.error('Failed to remove membership');
    } finally {
      setRemoving(false);
    }
  };

  const assignedOrgIds = new Set(memberships.map((m) => m.orgId));

  if (loading) return <div className="py-6 text-center text-gray-400">Loading...</div>;

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-gray-700">{memberships.length} organization(s)</h3>
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus size={14} className="mr-1" /> Add Assignment
          </Button>
        </div>

        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-500">
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {memberships.length === 0 && (
                <tr><td colSpan={3} className="px-4 py-6 text-center text-gray-400">No organizations assigned</td></tr>
              )}
              {memberships.map((m) => (
                <tr key={m.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{m.orgName || m.orgId}</td>
                  <td className="px-4 py-3 text-gray-600">{ROLE_OPTIONS.find((r) => r.value === m.role)?.label || m.role}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setRemoveTarget(m)} className="text-gray-400 hover:text-red-600" title="Remove">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Add Org Assignment</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">Organization</label>
                <select
                  value={newOrgId}
                  onChange={(e) => setNewOrgId(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="">Select...</option>
                  {orgs.filter((o) => !assignedOrgIds.has(o.id)).map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button onClick={handleAdd} disabled={!newOrgId || adding}>
                {adding ? 'Adding...' : 'Add'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!removeTarget}
        title="Remove Assignment"
        message={`Remove this user from ${removeTarget?.orgName || 'this organization'}? They will lose access to all resources in that organization.`}
        confirmLabel="Remove"
        variant="danger"
        loading={removing}
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </>
  );
}
