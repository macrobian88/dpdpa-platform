import { useState } from 'react';
import { Shield, AlertTriangle, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { applySdf } from '../../api/audits.js';
import Button from '../../components/Button.jsx';

const STATUS_LABELS = {
  draft: 'Draft',
  in_progress: 'In Progress',
  under_review: 'Under Review',
};

const STATUS_COLORS = {
  draft: 'bg-gray-100 text-gray-700',
  in_progress: 'bg-blue-100 text-blue-800',
  under_review: 'bg-purple-100 text-purple-800',
};

/**
 * @param {{ open: boolean, audits: Array<{id: string, title: string, status: string, frameworkId: string}>, onClose: () => void, onDone: () => void }} props
 */
export default function SdfDecisionModal({ open, audits, onClose, onDone }) {
  const [decisions, setDecisions] = useState(() =>
    Object.fromEntries((audits || []).map((a) => [a.id, 'apply']))
  );
  const [confirming, setConfirming] = useState(false);
  const [results, setResults] = useState(null);

  if (!open) return null;

  const setDecision = (auditId, value) =>
    setDecisions((prev) => ({ ...prev, [auditId]: value }));

  const handleConfirm = async () => {
    setConfirming(true);
    const applyIds = Object.entries(decisions)
      .filter(([, v]) => v === 'apply')
      .map(([id]) => id);

    const outcome = { applied: 0, skipped: 0, errors: [] };

    for (const id of applyIds) {
      try {
        const { data } = await applySdf(id);
        outcome.applied += 1;
      } catch (err) {
        outcome.errors.push({
          id,
          title: audits.find((a) => a.id === id)?.title,
          error: err.response?.data?.error || 'Failed',
        });
      }
    }

    outcome.skipped = audits.length - applyIds.length;

    if (outcome.errors.length === 0) {
      const messages = [];
      if (outcome.applied) messages.push(`${outcome.applied} audit(s) updated with SDF controls`);
      if (outcome.skipped) messages.push(`${outcome.skipped} audit(s) skipped`);
      toast.success(messages.join(', '));
      onDone();
    } else {
      setResults(outcome);
    }
    setConfirming(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-2xl rounded-xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-gray-200 px-6 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100">
            <AlertTriangle size={20} className="text-amber-600" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">SDF Status Change — Active Audits Found</h2>
            <p className="text-sm text-gray-500">
              {audits.length} active audit{audits.length !== 1 ? 's' : ''} may need SDF obligations added
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="max-h-96 overflow-y-auto px-6 py-4">
          <div className="space-y-4">
            {audits.map((audit) => (
              <div key={audit.id} className="rounded-lg border border-gray-200 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{audit.title}</p>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLORS[audit.status]}`}>
                      {STATUS_LABELS[audit.status]}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-2">
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 hover:bg-gray-50">
                    <input
                      type="radio"
                      name={`sdf-${audit.id}`}
                      value="apply"
                      checked={decisions[audit.id] === 'apply'}
                      onChange={() => setDecision(audit.id, 'apply')}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="text-sm font-medium text-gray-900">Add SDF obligations to this audit</p>
                      <p className="text-xs text-gray-500">SDF-only controls will be appended with status 'Not Started'</p>
                    </div>
                  </label>

                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 hover:bg-gray-50">
                    <input
                      type="radio"
                      name={`sdf-${audit.id}`}
                      value="skip"
                      checked={decisions[audit.id] === 'skip'}
                      onChange={() => setDecision(audit.id, 'skip')}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="text-sm font-medium text-gray-900">Apply only to future audits</p>
                      <p className="text-xs text-gray-500">This audit will continue without SDF obligations</p>
                    </div>
                  </label>
                </div>
              </div>
            ))}
          </div>

          {/* Error results */}
          {results?.errors?.length > 0 && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-medium text-red-800">Some audits failed to update:</p>
              <ul className="mt-2 space-y-1">
                {results.errors.map((e) => (
                  <li key={e.id} className="text-sm text-red-700">
                    {e.title}: {e.error}
                  </li>
                ))}
              </ul>
              {results.applied > 0 && (
                <p className="mt-2 flex items-center gap-1 text-sm text-green-700">
                  <CheckCircle size={14} /> {results.applied} audit(s) updated successfully
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={onClose} disabled={confirming}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={confirming}>
            <Shield size={14} className="mr-1.5" />
            {confirming ? 'Applying...' : 'Confirm'}
          </Button>
        </div>
      </div>
    </div>
  );
}
