import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ChevronDown, ChevronRight, Download, AlertTriangle, CheckCircle,
  Clock, User, Calendar, FileText, BarChart3, Filter, ArrowUpDown,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getGapAnalysis, createRemediation, updateRemediation, exportGapAnalysis } from '../../api/gapAnalysis.js';
import { listOrgUsers } from '../../api/orgUsers.js';
import Button from '../../components/Button.jsx';

const STATUS_BADGE = {
  non_compliant: { label: 'Non-Compliant', bg: 'bg-red-100 text-red-700' },
  partially_compliant: { label: 'Partially Compliant', bg: 'bg-yellow-100 text-yellow-700' },
};

const REM_STATUS_BADGE = {
  open: { label: 'Open', bg: 'bg-red-100 text-red-600', dot: 'bg-red-500' },
  in_progress: { label: 'In Progress', bg: 'bg-blue-100 text-blue-600', dot: 'bg-blue-500' },
  resolved: { label: 'Resolved', bg: 'bg-green-100 text-green-600', dot: 'bg-green-500' },
  deferred: { label: 'Deferred', bg: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' },
};

const REM_STATUS_OPTIONS = ['open', 'in_progress', 'resolved', 'deferred'];

/**
 * @param {{auditId: string, orgId: string, userOrgRole: string, isPlatformAdmin: boolean}} props
 */
export default function GapAnalysisTab({ auditId, orgId, userOrgRole, isPlatformAdmin }) {
  const [gaps, setGaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedGap, setExpandedGap] = useState(null);
  const [orgUsers, setOrgUsers] = useState([]);
  const [sortDir, setSortDir] = useState('desc');
  const [sectionFilter, setSectionFilter] = useState('');
  const [remStatusFilter, setRemStatusFilter] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef(null);

  const canWrite = isPlatformAdmin || ['assessment_executive', 'org_admin', 'org_executive_rw'].includes(userOrgRole);

  const fetchGaps = useCallback(async () => {
    try {
      const { data } = await getGapAnalysis(auditId);
      setGaps(data.data || []);
    } catch {
      toast.error('Failed to load gap analysis');
    } finally {
      setLoading(false);
    }
  }, [auditId]);

  useEffect(() => { fetchGaps(); }, [fetchGaps]);

  useEffect(() => {
    if (!orgId) return;
    listOrgUsers(orgId).then(({ data }) => setOrgUsers(data.data || [])).catch(() => {});
  }, [orgId]);

  useEffect(() => {
    const handleClick = (e) => { if (exportRef.current && !exportRef.current.contains(e.target)) setExportOpen(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const sections = [...new Set(gaps.map((g) => g.control.section?.title).filter(Boolean))].sort();

  const filtered = gaps
    .filter((g) => !sectionFilter || g.control.section?.title === sectionFilter)
    .filter((g) => {
      if (!remStatusFilter) return true;
      if (remStatusFilter === 'no_remediation') return !g.remediationItems.length;
      return g.remediationItems.some((r) => r.status === remStatusFilter);
    })
    .sort((a, b) => sortDir === 'desc'
      ? b.control.riskWeight - a.control.riskWeight
      : a.control.riskWeight - b.control.riskWeight
    );

  const totalGaps = gaps.length;
  const highRisk = gaps.filter((g) => g.control.riskWeight >= 8).length;
  const medRisk = gaps.filter((g) => g.control.riskWeight >= 5 && g.control.riskWeight < 8).length;
  const lowRisk = gaps.filter((g) => g.control.riskWeight < 5).length;
  const allRemItems = gaps.flatMap((g) => g.remediationItems);
  const resolvedCount = allRemItems.filter((r) => r.status === 'resolved').length;
  const remPct = allRemItems.length ? Math.round((resolvedCount / allRemItems.length) * 100) : 0;

  const handleExport = async (format) => {
    setExportOpen(false);
    try {
      const res = await exportGapAnalysis(auditId, format);
      const blob = new Blob([res.data], { type: format === 'pdf' ? 'application/pdf' : 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Gap_Analysis_${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(`Gap analysis exported as ${format.toUpperCase()}`);
    } catch {
      toast.error('Export failed');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <SummaryCard label="Total Gaps" value={totalGaps} color="text-gray-900" icon={AlertTriangle} />
        <SummaryCard label="High Risk (8-10)" value={highRisk} color="text-red-600" icon={AlertTriangle} />
        <SummaryCard label="Medium Risk (5-7)" value={medRisk} color="text-yellow-600" icon={AlertTriangle} />
        <SummaryCard label="Low Risk (1-4)" value={lowRisk} color="text-blue-600" icon={AlertTriangle} />
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-gray-500">Remediation</span>
            <CheckCircle size={16} className="text-green-500" />
          </div>
          <div className="mt-2 flex items-end gap-2">
            <span className="text-2xl font-bold text-green-600">{remPct}%</span>
            <span className="mb-0.5 text-xs text-gray-500">{resolvedCount}/{allRemItems.length} resolved</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-200">
            <div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${remPct}%` }} />
          </div>
        </div>
      </div>

      {/* Filters and export */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <Filter size={14} className="text-gray-400" />
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm"
          >
            <option value="">All sections</option>
            {sections.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>

        <select
          value={remStatusFilter}
          onChange={(e) => setRemStatusFilter(e.target.value)}
          className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm"
        >
          <option value="">All remediation status</option>
          <option value="no_remediation">No remediation</option>
          {REM_STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{REM_STATUS_BADGE[s].label}</option>
          ))}
        </select>

        <button
          onClick={() => setSortDir((d) => d === 'desc' ? 'asc' : 'desc')}
          className="flex items-center gap-1 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-600 hover:bg-gray-50"
        >
          <ArrowUpDown size={14} />
          Risk: {sortDir === 'desc' ? 'High→Low' : 'Low→High'}
        </button>

        <div className="ml-auto relative" ref={exportRef}>
          <Button variant="secondary" size="sm" onClick={() => setExportOpen(!exportOpen)}>
            <Download size={14} className="mr-1" /> Export <ChevronDown size={14} className="ml-1" />
          </Button>
          {exportOpen && (
            <div className="absolute right-0 top-full z-30 mt-1 w-48 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
              <button onClick={() => handleExport('csv')} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                <FileText size={14} /> Export CSV
              </button>
              <button onClick={() => handleExport('pdf')} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                <BarChart3 size={14} /> Export PDF
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Gap table */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
          <CheckCircle size={40} className="mx-auto text-green-400" />
          <p className="mt-3 text-sm font-medium text-gray-600">
            {totalGaps === 0 ? 'No compliance gaps found' : 'No gaps match the current filters'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="w-8 px-3 py-2.5" />
                <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Section</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Control</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Title</th>
                <th className="px-3 py-2.5 text-center text-xs font-semibold uppercase text-gray-500">Risk</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Status</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Remediation</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Owner</th>
                <th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Target</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((gap) => (
                <GapRow
                  key={gap.responseId}
                  gap={gap}
                  expanded={expandedGap === gap.responseId}
                  onToggle={() => setExpandedGap(expandedGap === gap.responseId ? null : gap.responseId)}
                  orgUsers={orgUsers}
                  auditId={auditId}
                  canWrite={canWrite}
                  onRefresh={fetchGaps}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, color, icon: Icon }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase text-gray-500">{label}</span>
        <Icon size={16} className="text-gray-400" />
      </div>
      <p className={`mt-2 text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}

function GapRow({ gap, expanded, onToggle, orgUsers, auditId, canWrite, onRefresh }) {
  const latestRem = gap.remediationItems[0];
  const remStatus = latestRem ? REM_STATUS_BADGE[latestRem.status] : null;
  const owner = latestRem?.assignee;
  const target = latestRem?.targetDate;

  return (
    <>
      <tr
        className={`cursor-pointer border-b border-gray-100 transition hover:bg-gray-50 ${expanded ? 'bg-primary-50' : ''}`}
        onClick={onToggle}
      >
        <td className="px-3 py-2.5 text-gray-400">
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </td>
        <td className="px-3 py-2.5 text-gray-600">{gap.control.section?.sectionRef || '—'}</td>
        <td className="px-3 py-2.5 font-medium text-gray-900">{gap.control.controlRef}</td>
        <td className="max-w-[200px] truncate px-3 py-2.5 text-gray-700">{gap.control.title}</td>
        <td className="px-3 py-2.5 text-center">
          <RiskBadge weight={gap.control.riskWeight} />
        </td>
        <td className="px-3 py-2.5">
          <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[gap.status]?.bg}`}>
            {STATUS_BADGE[gap.status]?.label}
          </span>
        </td>
        <td className="px-3 py-2.5">
          {remStatus ? (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${remStatus.bg}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${remStatus.dot}`} />
              {remStatus.label}
            </span>
          ) : (
            <span className="text-xs text-gray-400">None</span>
          )}
        </td>
        <td className="px-3 py-2.5 text-sm text-gray-600">{owner?.name || owner?.email || '—'}</td>
        <td className="px-3 py-2.5 text-sm text-gray-600">{target || '—'}</td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={9} className="bg-gray-50 p-0">
            <GapDetail gap={gap} orgUsers={orgUsers} auditId={auditId} canWrite={canWrite} onRefresh={onRefresh} />
          </td>
        </tr>
      )}
    </>
  );
}

function RiskBadge({ weight }) {
  let color = 'bg-blue-100 text-blue-700';
  if (weight >= 8) color = 'bg-red-100 text-red-700';
  else if (weight >= 5) color = 'bg-yellow-100 text-yellow-700';
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${color}`}>{weight}</span>;
}

function GapDetail({ gap, orgUsers, auditId, canWrite, onRefresh }) {
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ actionDescription: '', assignedTo: '', targetDate: '' });
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  const handleCreate = async () => {
    if (!form.actionDescription.trim()) return toast.error('Action description is required');
    setSaving(true);
    try {
      await createRemediation(auditId, {
        auditResponseId: gap.responseId,
        controlId: gap.control.id,
        actionDescription: form.actionDescription,
        assignedTo: form.assignedTo || null,
        targetDate: form.targetDate || null,
      });
      toast.success('Remediation item created');
      setForm({ actionDescription: '', assignedTo: '', targetDate: '' });
      setShowForm(false);
      onRefresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (itemId) => {
    setSaving(true);
    try {
      await updateRemediation(itemId, editForm);
      toast.success('Remediation item updated');
      setEditingId(null);
      onRefresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setEditForm({
      status: item.status,
      assignedTo: item.assignee?.id || '',
      targetDate: item.targetDate || '',
      resolutionNotes: item.resolutionNotes || '',
      actionDescription: item.actionDescription,
    });
  };

  return (
    <div className="space-y-4 px-6 py-4">
      {/* Control details */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div>
          <h4 className="text-xs font-semibold uppercase text-gray-500">Control Details</h4>
          <p className="mt-1 text-sm font-medium text-gray-900">{gap.control.controlRef} — {gap.control.title}</p>
          <p className="mt-1 text-sm text-gray-600">
            Section: {gap.control.section?.title || '—'} | Risk Weight: {gap.control.riskWeight}/10
          </p>
        </div>
        <div>
          <h4 className="text-xs font-semibold uppercase text-gray-500">Assessor Notes</h4>
          <p className="mt-1 text-sm text-gray-600">{gap.notes || 'No notes provided'}</p>
        </div>
      </div>

      {/* Existing remediation items */}
      {gap.remediationItems.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase text-gray-500">Remediation Items ({gap.remediationItems.length})</h4>
          <div className="mt-2 space-y-2">
            {gap.remediationItems.map((item) => (
              <div key={item.id} className="rounded-lg border border-gray-200 bg-white p-3">
                {editingId === item.id ? (
                  <EditRemediationForm
                    form={editForm}
                    setForm={setEditForm}
                    orgUsers={orgUsers}
                    saving={saving}
                    onSave={() => handleUpdate(item.id)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-gray-900">{item.actionDescription}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${REM_STATUS_BADGE[item.status].bg}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${REM_STATUS_BADGE[item.status].dot}`} />
                          {REM_STATUS_BADGE[item.status].label}
                        </span>
                        {item.assignee && (
                          <span className="flex items-center gap-1"><User size={12} />{item.assignee.name || item.assignee.email}</span>
                        )}
                        {item.targetDate && (
                          <span className="flex items-center gap-1"><Calendar size={12} />{item.targetDate}</span>
                        )}
                        {item.resolvedAt && (
                          <span className="flex items-center gap-1 text-green-600"><CheckCircle size={12} />Resolved {new Date(item.resolvedAt).toLocaleDateString()}</span>
                        )}
                        <span className="flex items-center gap-1"><Clock size={12} />Created {new Date(item.createdAt).toLocaleDateString()}</span>
                        {item.creator && <span>by {item.creator.name}</span>}
                      </div>
                      {item.resolutionNotes && (
                        <p className="mt-1.5 rounded bg-green-50 px-2 py-1 text-xs text-green-700">{item.resolutionNotes}</p>
                      )}
                    </div>
                    {canWrite && (
                      <button
                        onClick={() => startEdit(item)}
                        className="shrink-0 rounded px-2 py-1 text-xs text-primary-600 hover:bg-primary-50"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add new remediation */}
      {canWrite && (
        <div>
          {showForm ? (
            <div className="rounded-lg border border-primary-200 bg-primary-50/50 p-4">
              <h4 className="mb-3 text-sm font-semibold text-gray-700">New Remediation Action</h4>
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">Action Description *</label>
                  <textarea
                    value={form.actionDescription}
                    onChange={(e) => setForm({ ...form, actionDescription: e.target.value })}
                    rows={2}
                    className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
                    placeholder="Describe the remediation action..."
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">Assign To</label>
                    <select
                      value={form.assignedTo}
                      onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    >
                      <option value="">Unassigned</option>
                      {orgUsers.map((u) => (
                        <option key={u.id} value={u.id}>{u.name || u.email}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">Target Date</label>
                    <input
                      type="date"
                      value={form.targetDate}
                      onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
                  <Button variant="primary" size="sm" onClick={handleCreate} disabled={saving}>
                    {saving ? 'Saving...' : 'Create'}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowForm(true)}
              className="rounded-md border border-dashed border-gray-300 px-4 py-2 text-sm text-gray-500 hover:border-primary-400 hover:text-primary-600"
            >
              + Add Remediation Action
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function EditRemediationForm({ form, setForm, orgUsers, saving, onSave, onCancel }) {
  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-600">Action Description</label>
        <textarea
          value={form.actionDescription}
          onChange={(e) => setForm({ ...form, actionDescription: e.target.value })}
          rows={2}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">Status</label>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            {REM_STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{REM_STATUS_BADGE[s].label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">Assigned To</label>
          <select
            value={form.assignedTo}
            onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Unassigned</option>
            {orgUsers.map((u) => (
              <option key={u.id} value={u.id}>{u.name || u.email}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">Target Date</label>
          <input
            type="date"
            value={form.targetDate}
            onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-600">Resolution Notes</label>
          <input
            type="text"
            value={form.resolutionNotes}
            onChange={(e) => setForm({ ...form, resolutionNotes: e.target.value })}
            placeholder="Notes..."
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel}>Cancel</Button>
        <Button variant="primary" size="sm" onClick={onSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save'}
        </Button>
      </div>
    </div>
  );
}
