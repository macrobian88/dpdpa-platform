import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { getUserIpWhitelist, addIpWhitelist, removeIpWhitelist } from '../../../api/users.js';
import Button from '../../../components/Button.jsx';
import ConfirmModal from '../../../components/ConfirmModal.jsx';

/**
 * IP whitelist management tab.
 * @param {{ userId: string }} props
 */
export default function IpWhitelistTab({ userId }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newCidr, setNewCidr] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getUserIpWhitelist(userId);
      setEntries(data.data || []);
    } catch {
      toast.error('Failed to load IP whitelist');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const handleAdd = async () => {
    if (!newCidr.trim()) return;
    setAdding(true);
    try {
      await addIpWhitelist(userId, { cidr: newCidr.trim(), description: newDesc.trim() || undefined });
      toast.success('IP range added');
      setShowAdd(false);
      setNewCidr('');
      setNewDesc('');
      fetchEntries();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add IP range');
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await removeIpWhitelist(userId, removeTarget.id);
      toast.success('IP range removed');
      setRemoveTarget(null);
      fetchEntries();
    } catch {
      toast.error('Failed to remove IP range');
    } finally {
      setRemoving(false);
    }
  };

  if (loading) return <div className="py-6 text-center text-gray-400">Loading...</div>;

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-700">
            <Shield size={16} className="text-gray-400" />
            <span>{entries.length} rule(s)</span>
            {entries.length === 0 && <span className="text-gray-400">— all IPs allowed</span>}
          </div>
          <Button size="sm" onClick={() => setShowAdd(true)}>
            <Plus size={14} className="mr-1" /> Add CIDR
          </Button>
        </div>

        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs font-medium uppercase text-gray-500">
                <th className="px-4 py-3">CIDR</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3">Added</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {entries.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-400">No IP restrictions configured</td></tr>
              )}
              {entries.map((e) => (
                <tr key={e.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-gray-900">{e.cidr}</td>
                  <td className="px-4 py-3 text-gray-600">{e.description || '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{new Date(e.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setRemoveTarget(e)} className="text-gray-400 hover:text-red-600" title="Remove">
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
            <h3 className="text-lg font-semibold text-gray-900">Add IP Range</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700">CIDR</label>
                <input
                  type="text"
                  value={newCidr}
                  onChange={(e) => setNewCidr(e.target.value)}
                  placeholder="192.168.1.0/24"
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Description (optional)</label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Office network"
                  className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button onClick={handleAdd} disabled={!newCidr.trim() || adding}>
                {adding ? 'Adding...' : 'Add'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!removeTarget}
        title="Remove IP Range"
        message={`Remove ${removeTarget?.cidr}? If this was the only allowed range, all IPs will be permitted again.`}
        confirmLabel="Remove"
        variant="danger"
        loading={removing}
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </>
  );
}
