import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Play, Pause, Trash2, Pencil, Clock, Mail, X, Send, Calendar,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/Button.jsx';
import {
  listScheduledReports,
  createScheduledReport,
  updateScheduledReport,
  deleteScheduledReport,
  runScheduledReport,
} from '../../api/scheduledReports.js';
import { listOrganizations } from '../../api/organizations.js';
import { listFrameworks } from '../../api/frameworks.js';

const REPORT_TYPES = [
  { value: 'dashboard_summary', label: 'Dashboard Summary' },
  { value: 'audit_status', label: 'Audit Status' },
  { value: 'overdue_queries', label: 'Overdue Queries' },
];

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** @returns {JSX.Element} */
export default function ScheduledReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingReport, setEditingReport] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [orgs, setOrgs] = useState([]);
  const [frameworks, setFrameworks] = useState([]);

  const fetchReports = useCallback(async () => {
    try {
      const { data } = await listScheduledReports({ limit: 100 });
      setReports(data.data || []);
    } catch {
      toast.error('Failed to load scheduled reports');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchReports(); }, [fetchReports]);
  useEffect(() => {
    listOrganizations({ limit: 200 }).then(({ data }) => setOrgs(data.data || [])).catch(() => {});
    listFrameworks({ limit: 100 }).then(({ data }) => setFrameworks(data.data || [])).catch(() => {});
  }, []);

  const handleToggle = async (report) => {
    try {
      await updateScheduledReport(report.id, { is_active: !report.isActive });
      toast.success(report.isActive ? 'Schedule paused' : 'Schedule resumed');
      fetchReports();
    } catch {
      toast.error('Failed to update schedule');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteScheduledReport(id);
      toast.success('Schedule deleted');
      setDeleteConfirm(null);
      fetchReports();
    } catch {
      toast.error('Failed to delete schedule');
    }
  };

  const handleRunNow = async (report) => {
    try {
      await runScheduledReport(report.id);
      toast.success(`Report "${report.name}" triggered — emails will be sent shortly`);
    } catch {
      toast.error('Failed to trigger report');
    }
  };

  const openEdit = (report) => {
    setEditingReport(report);
    setShowModal(true);
  };

  const openCreate = () => {
    setEditingReport(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingReport(null);
  };

  const computeNextRun = (report) => {
    if (!report.isActive) return '—';
    const now = new Date();
    if (report.frequency === 'weekly' && report.dayOfWeek !== null) {
      const target = new Date(now);
      const diff = (report.dayOfWeek - now.getUTCDay() + 7) % 7 || 7;
      target.setUTCDate(target.getUTCDate() + diff);
      return target.toISOString().slice(0, 10);
    }
    if (report.frequency === 'monthly' && report.dayOfMonth !== null) {
      const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), report.dayOfMonth));
      if (target <= now) target.setUTCMonth(target.getUTCMonth() + 1);
      return target.toISOString().slice(0, 10);
    }
    return '—';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Scheduled Reports</h1>
          <p className="mt-1 text-sm text-gray-500">Automate recurring report generation and email delivery</p>
        </div>
        <Button variant="primary" onClick={openCreate}>
          <Plus size={16} className="mr-1.5" /> Create Schedule
        </Button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-gray-500">Loading...</div>
      ) : reports.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center">
          <Calendar size={36} className="mx-auto text-gray-400" />
          <p className="mt-2 text-sm text-gray-500">No scheduled reports yet</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={openCreate}>
            <Plus size={14} className="mr-1" /> Create your first schedule
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Type</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Frequency</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Next Run</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-gray-500">Recipients</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-gray-500">Status</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Last Run</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-2.5 font-medium text-gray-900">{r.name}</td>
                  <td className="px-4 py-2.5 text-gray-600">
                    {REPORT_TYPES.find((t) => t.value === r.reportType)?.label || r.reportType}
                  </td>
                  <td className="px-4 py-2.5 text-gray-600">
                    <span className="capitalize">{r.frequency}</span>
                    {r.frequency === 'weekly' && r.dayOfWeek !== null && (
                      <span className="ml-1 text-gray-400">({DAYS_OF_WEEK[r.dayOfWeek]?.slice(0, 3)})</span>
                    )}
                    {r.frequency === 'monthly' && r.dayOfMonth !== null && (
                      <span className="ml-1 text-gray-400">(Day {r.dayOfMonth})</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-gray-600">{computeNextRun(r)}</td>
                  <td className="px-4 py-2.5 text-center">
                    <span className="inline-flex items-center gap-1 text-gray-600">
                      <Mail size={13} /> {r.recipients?.length || 0}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      r.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {r.isActive ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-gray-500 text-xs">
                    {r.lastRunAt ? new Date(r.lastRunAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => handleRunNow(r)}
                        className="rounded p-1.5 text-gray-400 hover:bg-blue-50 hover:text-blue-600"
                        title="Run Now"
                      >
                        <Send size={14} />
                      </button>
                      <button
                        onClick={() => openEdit(r)}
                        className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={() => handleToggle(r)}
                        className={`rounded p-1.5 ${
                          r.isActive
                            ? 'text-gray-400 hover:bg-yellow-50 hover:text-yellow-600'
                            : 'text-gray-400 hover:bg-green-50 hover:text-green-600'
                        }`}
                        title={r.isActive ? 'Pause' : 'Resume'}
                      >
                        {r.isActive ? <Pause size={14} /> : <Play size={14} />}
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(r.id)}
                        className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <ScheduleModal
          report={editingReport}
          orgs={orgs}
          frameworks={frameworks}
          onClose={closeModal}
          onSaved={() => { closeModal(); fetchReports(); }}
        />
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-gray-900">Delete Schedule</h3>
            <p className="mt-2 text-sm text-gray-600">
              This will permanently delete this scheduled report. Recipients will no longer receive it.
            </p>
            <div className="mt-4 flex justify-end gap-3">
              <Button variant="secondary" size="sm" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
              <Button variant="danger" size="sm" onClick={() => handleDelete(deleteConfirm)}>Delete</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ScheduleModal({ report, orgs, frameworks, onClose, onSaved }) {
  const isEdit = !!report;
  const [name, setName] = useState(report?.name || '');
  const [reportType, setReportType] = useState(report?.reportType || 'dashboard_summary');
  const [frequency, setFrequency] = useState(report?.frequency || 'weekly');
  const [dayOfWeek, setDayOfWeek] = useState(report?.dayOfWeek ?? 1);
  const [dayOfMonth, setDayOfMonth] = useState(report?.dayOfMonth ?? 1);
  const [recipients, setRecipients] = useState(report?.recipients || []);
  const [emailInput, setEmailInput] = useState('');
  const [selectedOrgs, setSelectedOrgs] = useState(report?.filters?.org_ids || []);
  const [selectedFrameworks, setSelectedFrameworks] = useState(report?.filters?.framework_ids || []);
  const [saving, setSaving] = useState(false);

  const addEmail = () => {
    const email = emailInput.trim().toLowerCase();
    if (!email) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast.error('Invalid email');
    if (recipients.includes(email)) return toast.error('Already added');
    setRecipients([...recipients, email]);
    setEmailInput('');
  };

  const removeEmail = (email) => setRecipients(recipients.filter((e) => e !== email));

  const handleEmailKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addEmail();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Name is required');
    if (!recipients.length) return toast.error('At least one recipient required');

    const payload = {
      name: name.trim(),
      report_type: reportType,
      frequency,
      day_of_week: frequency === 'weekly' ? dayOfWeek : null,
      day_of_month: frequency === 'monthly' ? dayOfMonth : null,
      recipients,
      filters: {},
    };
    if (selectedOrgs.length) payload.filters.org_ids = selectedOrgs;
    if (selectedFrameworks.length) payload.filters.framework_ids = selectedFrameworks;

    setSaving(true);
    try {
      if (isEdit) {
        await updateScheduledReport(report.id, payload);
        toast.success('Schedule updated');
      } else {
        await createScheduledReport(payload);
        toast.success('Schedule created');
      }
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save schedule');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 pt-16 pb-8">
      <div className="w-full max-w-lg rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">
            {isEdit ? 'Edit Schedule' : 'Create Schedule'}
          </h3>
          <button onClick={onClose} className="rounded p-1 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {/* Name */}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Weekly Compliance Summary"
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
            />
          </div>

          {/* Report Type */}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            >
              {REPORT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>

          {/* Frequency */}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Frequency</label>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>

              {frequency === 'weekly' ? (
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(parseInt(e.target.value, 10))}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                >
                  {DAYS_OF_WEEK.map((d, i) => <option key={i} value={i}>{d}</option>)}
                </select>
              ) : (
                <select
                  value={dayOfMonth}
                  onChange={(e) => setDayOfMonth(parseInt(e.target.value, 10))}
                  className="rounded-md border border-gray-300 px-3 py-2 text-sm"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>Day {d}</option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Recipients */}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Recipients</label>
            <div className="rounded-md border border-gray-300 p-2">
              <div className="flex flex-wrap gap-1.5">
                {recipients.map((email) => (
                  <span key={email} className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-700">
                    {email}
                    <button type="button" onClick={() => removeEmail(email)} className="ml-0.5 text-primary-400 hover:text-primary-600">
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  onKeyDown={handleEmailKeyDown}
                  placeholder="Add email and press Enter"
                  className="flex-1 border-0 bg-transparent px-1 py-1 text-sm focus:outline-none focus:ring-0"
                />
                <button type="button" onClick={addEmail} className="text-xs font-medium text-primary-600 hover:text-primary-700">
                  Add
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs text-gray-400">{recipients.length} recipient(s)</p>
          </div>

          {/* Filters */}
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Filters <span className="font-normal text-gray-400">(optional — blank means all)</span>
            </label>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-gray-500">Organizations</label>
                <MultiSelect
                  options={orgs.map((o) => ({ value: o.id, label: o.name }))}
                  selected={selectedOrgs}
                  onChange={setSelectedOrgs}
                  placeholder="All organizations"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-gray-500">Frameworks</label>
                <MultiSelect
                  options={frameworks.map((f) => ({ value: f.id, label: `${f.name} v${f.version}` }))}
                  selected={selectedFrameworks}
                  onChange={setSelectedFrameworks}
                  placeholder="All frameworks"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
            <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
            <Button variant="primary" type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Update' : 'Create'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function MultiSelect({ options, selected, onChange, placeholder }) {
  const [open, setOpen] = useState(false);

  const toggle = (value) => {
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value]
    );
  };

  const selectedLabels = options
    .filter((o) => selected.includes(o.value))
    .map((o) => o.label);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between rounded-md border border-gray-300 bg-white px-3 py-2 text-left text-sm"
      >
        <span className={selected.length ? 'text-gray-900' : 'text-gray-400'}>
          {selected.length ? `${selected.length} selected` : placeholder}
        </span>
        <svg className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {selected.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {selectedLabels.map((label, i) => (
            <span key={selected[i]} className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
              {label.length > 25 ? label.slice(0, 25) + '...' : label}
              <button type="button" onClick={() => toggle(selected[i])} className="text-gray-400 hover:text-gray-600">
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
            {options.length === 0 ? (
              <div className="px-3 py-2 text-xs text-gray-400">No options</div>
            ) : (
              options.map((opt) => (
                <label
                  key={opt.value}
                  className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(opt.value)}
                    onChange={() => toggle(opt.value)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="truncate">{opt.label}</span>
                </label>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
