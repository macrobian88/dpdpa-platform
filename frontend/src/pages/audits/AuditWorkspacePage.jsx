import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Play, Pause, Send, CheckCircle, Lock, Unlock,
  BarChart3, ClipboardList, FileText, MessageSquare, Clock,
  Shield, Users, UserPlus, UserCheck, X, ChevronDown, ChevronRight,
  Upload, Download, Eye, AlertTriangle, Trash2, PenLine, Info, Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getAudit, updateAuditStatus, addAssignee, removeAssignee, unlockResponse, listDelegates, createDelegates, removeDelegate, initiateSignoff, verifySignoff, listSignoffs } from '../../api/audits.js';
import { listOrgUsers } from '../../api/orgUsers.js';
import { listQueries, createQuery } from '../../api/queries.js';
import { getMergedTemplates } from '../../api/queryTemplates.js';
import { generateReport, getReportStatus } from '../../api/auditReport.js';
import { useAuth } from '../../hooks/useAuth.js';
import { getRoleForOrg } from '../../utils/permissions.js';
import Button from '../../components/Button.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';
import GapAnalysisTab from './GapAnalysisTab.jsx';
import EvidenceTab, { PreviewModal, SCAN_STATUS_CONFIG, formatFileSize } from './EvidenceTab.jsx';
import { uploadEvidence, deleteEvidence, previewEvidence, getControlTemplates, downloadTemplate } from '../../api/evidence.js';

const STATUS_COLORS = {
  draft: 'bg-gray-100 text-gray-700',
  in_progress: 'bg-blue-100 text-blue-800',
  paused: 'bg-yellow-100 text-yellow-800',
  under_review: 'bg-purple-100 text-purple-800',
  completed: 'bg-green-100 text-green-800',
  closed: 'bg-gray-200 text-gray-600',
};

const STATUS_LABELS = {
  draft: 'Draft',
  in_progress: 'In Progress',
  paused: 'Paused',
  under_review: 'Under Review',
  completed: 'Completed',
  closed: 'Closed',
};

const RESPONSE_STATUS_COLORS = {
  not_started: 'bg-gray-100 text-gray-600',
  in_progress: 'bg-blue-100 text-blue-700',
  compliant: 'bg-green-100 text-green-700',
  partially_compliant: 'bg-yellow-100 text-yellow-700',
  non_compliant: 'bg-red-100 text-red-700',
  not_applicable: 'bg-gray-50 text-gray-500',
};

const RESPONSE_STATUS_LABELS = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  compliant: 'Compliant',
  partially_compliant: 'Partial',
  non_compliant: 'Non-Compliant',
  not_applicable: 'N/A',
};

const REVIEW_STATUS_COLORS = {
  pending: 'bg-yellow-100 text-yellow-700',
  accepted: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

const BASE_TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'assessment', label: 'Assessment', icon: ClipboardList },
  { id: 'evidence', label: 'Evidence', icon: FileText },
  { id: 'delegates', label: 'Delegates', icon: UserCheck, roles: ['org_admin', 'platform_admin'] },
  { id: 'gap-analysis', label: 'Gap Analysis', icon: AlertTriangle },
  { id: 'queries', label: 'Queries', icon: MessageSquare },
  { id: 'timeline', label: 'Timeline', icon: Clock },
];

const LOCKED_STATUSES = new Set(['under_review', 'completed', 'closed']);
const ORG_WRITER_ROLES = new Set(['org_admin', 'org_executive_rw']);

const TRANSITIONS = {
  draft: [{ to: 'in_progress', label: 'Start Assessment', icon: Play, variant: 'primary' }],
  in_progress: [
    { to: 'under_review', label: 'Submit for Review', icon: Send, variant: 'primary' },
    { to: 'paused', label: 'Pause', icon: Pause, variant: 'secondary' },
  ],
  paused: [{ to: 'in_progress', label: 'Resume', icon: Play, variant: 'primary' }],
  under_review: [
    { to: 'completed', label: 'Complete', icon: CheckCircle, variant: 'primary' },
    { to: 'in_progress', label: 'Back to In Progress', icon: Play, variant: 'secondary' },
  ],
  completed: [{ to: 'closed', label: 'Close Audit', icon: Lock, variant: 'secondary' }],
  closed: [],
};

const TRANSITION_WARNINGS = {
  under_review: 'This will lock all responses for the organization. Org users will not be able to make changes until the review is complete.',
  in_progress_from_review: 'Only rejected responses will be editable. Accepted responses remain locked until an assessor unlocks them.',
};

/**
 * @returns {JSX.Element}
 */
export default function AuditWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [audit, setAudit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [statusModal, setStatusModal] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [selectedSection, setSelectedSection] = useState(null);
  const [expandedControl, setExpandedControl] = useState(null);
  const [delegates, setDelegates] = useState([]);
  const [signoffs, setSignoffs] = useState([]);

  const fetchDelegates = useCallback(async (auditId) => {
    try {
      const { data } = await listDelegates(auditId);
      setDelegates(data.data || []);
    } catch { /* delegates are optional — fail silently */ }
  }, []);

  const fetchSignoffs = useCallback(async (auditId) => {
    try {
      const { data } = await listSignoffs(auditId);
      setSignoffs(data.data || []);
    } catch { /* signoffs are optional — fail silently */ }
  }, []);

  const fetchAudit = useCallback(async () => {
    try {
      const { data } = await getAudit(id);
      setAudit(data.data);
      if (!selectedSection && data.data?.responses?.length) {
        const sectionIds = [...new Set(data.data.responses.map((r) => r.control?.sectionId).filter(Boolean))];
        if (sectionIds.length) setSelectedSection(sectionIds[0]);
      }
    } catch {
      toast.error('Failed to load audit');
      navigate('/audits');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, selectedSection]);

  useEffect(() => { fetchAudit(); fetchDelegates(id); fetchSignoffs(id); }, [fetchAudit, fetchDelegates, fetchSignoffs, id]);

  const handleStatusChange = async () => {
    if (!statusModal) return;
    setStatusLoading(true);
    try {
      await updateAuditStatus(id, statusModal.to);
      toast.success(`Status changed to ${STATUS_LABELS[statusModal.to]}`);
      setStatusModal(null);
      fetchAudit();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update status');
    } finally {
      setStatusLoading(false);
    }
  };

  const handleRemoveAssignee = async (userId) => {
    try {
      await removeAssignee(id, userId);
      toast.success('Assignee removed');
      fetchAudit();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to remove assignee');
    }
  };

  if (loading) return <div className="py-12 text-center text-gray-400">Loading audit...</div>;
  if (!audit) return null;

  const progress = audit.progress || {};
  const responses = audit.responses || [];
  const assignees = audit.assignees || [];
  const transitions = TRANSITIONS[audit.status] || [];

  const sectionMap = {};
  for (const r of responses) {
    const secId = r.control?.sectionId;
    if (!secId) continue;
    if (!sectionMap[secId]) {
      sectionMap[secId] = { id: secId, controls: [], total: 0, done: 0 };
    }
    sectionMap[secId].controls.push(r);
    sectionMap[secId].total += 1;
    if (!['not_started', 'in_progress'].includes(r.status)) sectionMap[secId].done += 1;
  }
  const sections = Object.values(sectionMap);

  const totalControls = progress.total || 0;
  const completedControls = (progress.byStatus?.compliant || 0) +
    (progress.byStatus?.partially_compliant || 0) +
    (progress.byStatus?.non_compliant || 0) +
    (progress.byStatus?.not_applicable || 0);
  const pct = totalControls ? Math.round((completedControls / totalControls) * 100) : 0;
  const userOrgRole = getRoleForOrg(user, audit.orgId);
  const visibleTabs = BASE_TABS.filter((t) => {
    if (!t.roles) return true;
    if (t.roles.includes(userOrgRole)) return true;
    if (t.roles.includes('platform_admin') && user?.isPlatformAdmin) return true;
    return false;
  });

  const assessorSignoff = signoffs.find((s) => s.role === 'assessor' && s.otpVerified);
  const orgAdminSignoff = signoffs.find((s) => s.role === 'org_admin' && s.otpVerified);
  const bothSigned = !!assessorSignoff && !!orgAdminSignoff;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/audits')} className="rounded p-1 hover:bg-gray-100">
            <ArrowLeft size={20} />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{audit.title}</h1>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[audit.status]}`}>
                {STATUS_LABELS[audit.status]}
              </span>
              {audit.includesSdf && (
                <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                  <Shield size={12} /> SDF
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {audit.organization?.name} &middot; {audit.framework?.name} v{audit.framework?.version}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {transitions.map((t) => {
            const isCloseDisabled = t.to === 'closed' && (!bothSigned || !user?.isPlatformAdmin);
            return (
              <div key={t.to} className="relative group">
                <Button
                  variant={t.variant}
                  size="sm"
                  onClick={() => setStatusModal(t)}
                  disabled={isCloseDisabled}
                >
                  <t.icon size={14} className="mr-1" /> {t.label}
                </Button>
                {isCloseDisabled && (
                  <div className="absolute right-0 top-full z-20 mt-1 hidden w-56 rounded-lg bg-gray-900 px-3 py-2 text-xs text-white shadow-lg group-hover:block">
                    <div className="flex items-start gap-1.5">
                      <Info size={12} className="mt-0.5 shrink-0" />
                      <span>
                        {!bothSigned
                          ? 'Both assessor and org admin must sign off before closing'
                          : 'Only platform admins can close the audit'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-6">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 border-b-2 px-1 py-3 text-sm font-medium transition ${
                  active
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
                }`}
              >
                <Icon size={16} /> {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <OverviewTab audit={audit} progress={progress} pct={pct} totalControls={totalControls} completedControls={completedControls} sections={sections} assignees={assignees} onRemoveAssignee={handleRemoveAssignee} user={user} userOrgRole={userOrgRole} signoffs={signoffs} onRefreshSignoffs={() => fetchSignoffs(id)} onRefresh={fetchAudit} />
      )}
      {activeTab === 'assessment' && (
        <AssessmentTab sections={sections} selectedSection={selectedSection} onSelectSection={setSelectedSection} expandedControl={expandedControl} onToggleControl={setExpandedControl} audit={audit} user={user} userOrgRole={userOrgRole} delegates={delegates} onRefresh={fetchAudit} />
      )}
      {activeTab === 'evidence' && <EvidenceTab auditId={audit.id} sections={sections} />}
      {activeTab === 'delegates' && (
        <DelegatesTab audit={audit} delegates={delegates} onRefresh={() => fetchDelegates(id)} />
      )}
      {activeTab === 'gap-analysis' && (
        <GapAnalysisTab auditId={audit.id} orgId={audit.organizationId} userOrgRole={userOrgRole} isPlatformAdmin={user?.isPlatformAdmin} />
      )}
      {activeTab === 'queries' && <QueriesTab audit={audit} sections={sections} user={user} userOrgRole={userOrgRole} />}
      {activeTab === 'timeline' && <TimelineTab audit={audit} />}

      {/* Status transition modal */}
      <StatusTransitionModal
        statusModal={statusModal}
        auditStatus={audit.status}
        loading={statusLoading}
        onConfirm={handleStatusChange}
        onCancel={() => setStatusModal(null)}
      />
    </div>
  );
}

function ExportReportDropdown({ auditId, orgName, auditTitle }) {
  const [open, setOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [reportType, setReportType] = useState(null);
  const [error, setError] = useState(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClick = (e) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const buildFileName = (type) => {
    const safeName = (orgName || 'Org').replace(/[^a-zA-Z0-9]/g, '_');
    const safeTitle = (auditTitle || 'Audit').replace(/[^a-zA-Z0-9]/g, '_');
    const date = new Date().toISOString().slice(0, 10);
    return `${safeName}_DPDPA_Audit_${safeTitle}_${date}.pdf`;
  };

  const handleExport = async (type) => {
    setOpen(false);
    setReportType(type);
    setGenerating(true);
    setError(null);

    try {
      const initRes = await generateReport(auditId, type);
      const initData = initRes.data.data;

      if (initData.status === 'completed' && initData.downloadUrl) {
        triggerDownload(initData.downloadUrl, buildFileName(type));
        setGenerating(false);
        toast.success('Report downloaded');
        return;
      }

      let attempts = 0;
      const maxAttempts = 60;
      const poll = setInterval(async () => {
        attempts++;
        try {
          const statusRes = await getReportStatus(auditId, type);
          const status = statusRes.data.data;

          if (status.status === 'completed' && status.downloadUrl) {
            clearInterval(poll);
            triggerDownload(status.downloadUrl, buildFileName(type));
            setGenerating(false);
            toast.success('Report downloaded');
          } else if (status.status === 'failed') {
            clearInterval(poll);
            setError(status.error || 'Report generation failed');
          } else if (attempts >= maxAttempts) {
            clearInterval(poll);
            setError('Report generation timed out. Please try again.');
          }
        } catch {
          clearInterval(poll);
          setError('Failed to check report status');
        }
      }, 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to start report generation');
    }
  };

  const handleRetry = () => {
    if (reportType) handleExport(reportType);
  };

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <Button variant="secondary" size="sm" onClick={() => setOpen(!open)}>
          <Download size={14} className="mr-1" /> Export Report <ChevronDown size={14} className="ml-1" />
        </Button>
        {open && (
          <div className="absolute right-0 top-full z-30 mt-1 w-56 rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
            <button onClick={() => handleExport('full')} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <FileText size={14} /> Full Report (PDF)
            </button>
            <button onClick={() => handleExport('executive')} className="flex w-full items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <BarChart3 size={14} /> Executive Summary (PDF)
            </button>
          </div>
        )}
      </div>

      {generating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-xl">
            {error ? (
              <>
                <div className="flex items-center gap-2 text-red-600">
                  <AlertTriangle size={20} />
                  <h3 className="font-semibold">Report Generation Failed</h3>
                </div>
                <p className="mt-2 text-sm text-gray-600">{error}</p>
                <div className="mt-4 flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => { setGenerating(false); setError(null); }}>Cancel</Button>
                  <Button variant="primary" size="sm" onClick={handleRetry}>Retry</Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-primary-500" />
                  <div>
                    <h3 className="font-semibold text-gray-900">Generating Report</h3>
                    <p className="text-sm text-gray-500">This may take a moment...</p>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function triggerDownload(url, filename) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function OverviewTab({ audit, progress, pct, totalControls, completedControls, sections, assignees, onRemoveAssignee, user, userOrgRole, signoffs, onRefreshSignoffs, onRefresh }) {
  const byStatus = progress.byStatus || {};
  const isPlatformAdmin = user?.isPlatformAdmin;

  const donutSegments = Object.entries(RESPONSE_STATUS_LABELS).map(([key, label]) => ({
    key,
    label,
    count: byStatus[key] || 0,
    color: {
      not_started: '#9ca3af',
      in_progress: '#3b82f6',
      compliant: '#22c55e',
      partially_compliant: '#eab308',
      non_compliant: '#ef4444',
      not_applicable: '#d1d5db',
    }[key],
  }));

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Progress */}
      <div className="rounded-lg border border-gray-200 bg-white p-6 lg:col-span-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-700 uppercase">Progress</h3>
          <ExportReportDropdown auditId={audit.id} orgName={audit.organization?.name} auditTitle={audit.title} />
        </div>
        <div className="mt-4 flex items-center gap-8">
          <div className="relative h-32 w-32">
            <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e5e7eb" strokeWidth="3" />
              <circle
                cx="18" cy="18" r="15.5" fill="none" stroke="#6366f1" strokeWidth="3"
                strokeDasharray={`${pct} ${100 - pct}`}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-gray-900">{pct}%</span>
              <span className="text-xs text-gray-500">{completedControls}/{totalControls}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {donutSegments.map((s) => (
              <div key={s.key} className="flex items-center gap-1.5">
                <span className="block h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="text-xs text-gray-600">{s.label}: {s.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Section progress */}
        <div className="mt-6 space-y-2">
          {sections.map((sec) => {
            const secPct = sec.total ? Math.round((sec.done / sec.total) * 100) : 0;
            return (
              <div key={sec.id} className="flex items-center gap-3">
                <div className="w-36 truncate text-xs text-gray-600">Section</div>
                <div className="flex-1">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                    <div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${secPct}%` }} />
                  </div>
                </div>
                <span className="w-10 text-right text-xs text-gray-500">{secPct}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Metadata + Assignees */}
      <div className="space-y-6">
        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <h3 className="text-sm font-semibold text-gray-700 uppercase">Details</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Organization</dt>
              <dd className="font-medium text-gray-900">{audit.organization?.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Framework</dt>
              <dd className="font-medium text-gray-900">{audit.framework?.name} v{audit.framework?.version}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Created by</dt>
              <dd className="font-medium text-gray-900">{audit.creator?.name || audit.creator?.email || '—'}</dd>
            </div>
            {audit.auditPeriodStart && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Period</dt>
                <dd className="font-medium text-gray-900">
                  {new Date(audit.auditPeriodStart).toLocaleDateString()} – {new Date(audit.auditPeriodEnd).toLocaleDateString()}
                </dd>
              </div>
            )}
          </dl>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-700 uppercase">Assignees</h3>
            <Users size={16} className="text-gray-400" />
          </div>
          {assignees.length === 0 ? (
            <p className="mt-3 text-sm text-gray-400">No assessors assigned</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {assignees.map((a) => (
                <li key={a.id} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{a.user?.name || a.user?.email}</p>
                    <p className="text-xs text-gray-500 capitalize">{a.role?.replace('_', ' ')}</p>
                  </div>
                  {isPlatformAdmin && audit.status === 'draft' && (
                    <button
                      onClick={() => onRemoveAssignee(a.userId)}
                      className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500"
                    >
                      <X size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Sign-Off section — visible when audit is completed or closed */}
        {(audit.status === 'completed' || audit.status === 'closed') && (
          <SignOffCard
            audit={audit}
            user={user}
            userOrgRole={userOrgRole}
            signoffs={signoffs}
            onRefresh={onRefreshSignoffs}
          />
        )}
      </div>
    </div>
  );
}

function SignOffCard({ audit, user, userOrgRole, signoffs, onRefresh }) {
  const [step, setStep] = useState(null); // null | 'confirm' | 'otp'
  const [otpValue, setOtpValue] = useState('');
  const [loading, setLoading] = useState(false);

  const assessorSignoff = signoffs.find((s) => s.role === 'assessor' && s.otpVerified);
  const orgAdminSignoff = signoffs.find((s) => s.role === 'org_admin' && s.otpVerified);

  const isAssessor = userOrgRole === 'assessment_executive' || user?.isPlatformAdmin;
  const isOrgAdmin = userOrgRole === 'org_admin';

  const canSign =
    (isAssessor && !assessorSignoff) || (isOrgAdmin && !orgAdminSignoff);

  const handleInitiate = async () => {
    setLoading(true);
    try {
      await initiateSignoff(audit.id);
      toast.success('OTP sent to your email');
      setStep('otp');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to initiate sign-off');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    if (otpValue.length !== 6) return;
    setLoading(true);
    try {
      await verifySignoff(audit.id, { otp: otpValue });
      toast.success('Sign-off recorded');
      setStep(null);
      setOtpValue('');
      onRefresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 uppercase">Sign-Off</h3>
        <PenLine size={16} className="text-gray-400" />
      </div>

      <div className="mt-4 space-y-3">
        {/* Assessor sign-off status */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">Assessor</span>
          {assessorSignoff ? (
            <div className="flex items-center gap-1.5 text-sm text-green-700">
              <CheckCircle size={14} />
              <span>Signed by {assessorSignoff.user?.name || assessorSignoff.user?.email}</span>
              <span className="text-xs text-gray-400 ml-1">
                {new Date(assessorSignoff.signedAt).toLocaleDateString()}
              </span>
            </div>
          ) : (
            <span className="flex items-center gap-1.5 text-sm text-amber-600">
              <Clock size={14} /> Pending
            </span>
          )}
        </div>

        {/* Org Admin sign-off status */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">Org Admin</span>
          {orgAdminSignoff ? (
            <div className="flex items-center gap-1.5 text-sm text-green-700">
              <CheckCircle size={14} />
              <span>Signed by {orgAdminSignoff.user?.name || orgAdminSignoff.user?.email}</span>
              <span className="text-xs text-gray-400 ml-1">
                {new Date(orgAdminSignoff.signedAt).toLocaleDateString()}
              </span>
            </div>
          ) : (
            <span className="flex items-center gap-1.5 text-sm text-amber-600">
              <Clock size={14} /> Pending
            </span>
          )}
        </div>
      </div>

      {/* Sign-off action — only when audit is completed and user hasn't signed */}
      {audit.status === 'completed' && canSign && !step && (
        <div className="mt-4">
          <Button variant="primary" size="sm" className="w-full" onClick={() => setStep('confirm')}>
            <PenLine size={14} className="mr-1" /> Sign Off
          </Button>
        </div>
      )}

      {/* Confirmation modal */}
      {step === 'confirm' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl">
            <div className="px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">Digital Sign-Off</h3>
              <p className="mt-2 text-sm text-gray-600">
                You are digitally signing off on this audit as <span className="font-medium">{isAssessor ? 'Assessor' : 'Org Admin'}</span>.
                An OTP will be sent to verify your identity.
              </p>
              <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
                <div className="flex items-start gap-2">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <span>This action is binding and will be recorded with your identity and timestamp.</span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
              <Button variant="secondary" onClick={() => setStep(null)} disabled={loading}>Cancel</Button>
              <Button variant="primary" onClick={handleInitiate} disabled={loading}>
                {loading ? 'Sending OTP...' : 'Proceed'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* OTP verification modal */}
      {step === 'otp' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl">
            <div className="px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">Verify OTP</h3>
              <p className="mt-2 text-sm text-gray-600">
                Enter the 6-digit code sent to your email to complete the sign-off.
              </p>
              <div className="mt-4">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpValue}
                  onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 text-center text-2xl font-mono tracking-[0.5em] focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                  placeholder="000000"
                  autoFocus
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
              <Button variant="secondary" onClick={() => { setStep(null); setOtpValue(''); }} disabled={loading}>Cancel</Button>
              <Button variant="primary" onClick={handleVerify} disabled={loading || otpValue.length !== 6}>
                {loading ? 'Verifying...' : 'Verify & Sign Off'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AssessmentTab({ sections, selectedSection, onSelectSection, expandedControl, onToggleControl, audit, user, userOrgRole, delegates, onRefresh }) {
  const isAuditLocked = LOCKED_STATUSES.has(audit.status);
  const isOrgWriter = ORG_WRITER_ROLES.has(userOrgRole);
  const isAssessor = userOrgRole === 'assessment_executive' || user?.isPlatformAdmin;
  const isOrgExecRw = userOrgRole === 'org_executive_rw';
  const isOrgAdmin = userOrgRole === 'org_admin' || user?.isPlatformAdmin;

  // Build delegation maps
  const delegatedSectionIds = new Set(
    (delegates || []).filter((d) => d.userId === user?.id).map((d) => d.sectionId)
  );
  const sectionDelegateMap = {};
  for (const d of delegates || []) {
    if (!sectionDelegateMap[d.sectionId]) sectionDelegateMap[d.sectionId] = [];
    sectionDelegateMap[d.sectionId].push(d);
  }

  // org_executive_rw: only show delegated sections
  const visibleSections = isOrgExecRw && !user?.isPlatformAdmin
    ? sections.filter((sec) => delegatedSectionIds.has(sec.id))
    : sections;

  const currentControls = visibleSections.find((s) => s.id === selectedSection)?.controls || [];

  const [unlockModal, setUnlockModal] = useState(null);
  const [unlockReason, setUnlockReason] = useState('');
  const [unlockLoading, setUnlockLoading] = useState(false);

  const handleUnlock = async () => {
    if (!unlockModal || !unlockReason.trim()) return;
    setUnlockLoading(true);
    try {
      await unlockResponse(audit.id, unlockModal.id, { reason: unlockReason.trim() });
      toast.success(`Control ${unlockModal.control?.controlRef} unlocked`);
      setUnlockModal(null);
      setUnlockReason('');
      onRefresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to unlock response');
    } finally {
      setUnlockLoading(false);
    }
  };

  return (
    <div className="flex gap-6">
      {/* Audit-level lock banner for org users */}
      {isAuditLocked && isOrgWriter && (
        <div className="absolute left-0 right-0 top-0 z-10">
          <div className="mx-auto flex max-w-5xl items-center gap-2 rounded-b-lg bg-purple-50 px-4 py-2.5 text-sm text-purple-700 shadow-sm">
            <Lock size={14} /> Audit is {audit.status.replace('_', ' ')} — all controls are locked for your role
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div className="w-64 shrink-0 space-y-1">
        <h3 className="mb-3 text-xs font-semibold uppercase text-gray-500">Sections</h3>
        {visibleSections.map((sec, i) => {
          const secPct = sec.total ? Math.round((sec.done / sec.total) * 100) : 0;
          const active = selectedSection === sec.id;
          const secDelegates = sectionDelegateMap[sec.id] || [];
          const hasDelegates = secDelegates.length > 0;
          return (
            <button
              key={sec.id}
              onClick={() => onSelectSection(sec.id)}
              className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${
                active ? 'bg-primary-50 text-primary-700 font-medium' : 'text-gray-700 hover:bg-gray-50'
              }`}
              title={isOrgAdmin && hasDelegates ? `Delegated to: ${secDelegates.map((d) => d.user?.name || d.user?.email).join(', ')}` : undefined}
            >
              <span className="flex items-center gap-1.5 truncate">
                Section {i + 1}
                {isOrgAdmin && hasDelegates && (
                  <UserCheck size={12} className="text-green-500 shrink-0" />
                )}
              </span>
              <span className={`ml-2 text-xs ${active ? 'text-primary-500' : 'text-gray-400'}`}>{secPct}%</span>
            </button>
          );
        })}
        {visibleSections.length === 0 && isOrgExecRw && (
          <div className="rounded-lg bg-gray-50 p-4 text-center">
            <UserCheck size={24} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm text-gray-500">No sections assigned to you.</p>
            <p className="mt-1 text-xs text-gray-400">Contact your organization admin.</p>
          </div>
        )}
        {visibleSections.length === 0 && !isOrgExecRw && <p className="text-sm text-gray-400">No sections</p>}
      </div>

      {/* Controls */}
      <div className="flex-1 space-y-3">
        {currentControls.length === 0 ? (
          <div className="py-12 text-center text-gray-400">Select a section to view controls</div>
        ) : (
          currentControls.map((resp) => {
            const ctrl = resp.control || {};
            const expanded = expandedControl === resp.id;
            const isLocked = resp.isLocked;
            const fieldsDisabled = isAuditLocked || (isLocked && isOrgWriter);
            const showLockedBanner = isLocked && isOrgWriter;
            const reviewerName = resp.reviewer?.name || resp.reviewer?.email;
            const lockedDate = resp.lockedAt ? new Date(resp.lockedAt).toLocaleDateString() : null;

            return (
              <div key={resp.id} className={`rounded-lg border bg-white ${isLocked ? 'border-amber-200' : 'border-gray-200'}`}>
                <button
                  onClick={() => onToggleControl(expanded ? null : resp.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left"
                >
                  {expanded ? <ChevronDown size={16} className="text-gray-400" /> : <ChevronRight size={16} className="text-gray-400" />}
                  <span className="text-xs font-mono text-gray-500">{ctrl.controlRef}</span>
                  <span className="flex-1 text-sm font-medium text-gray-900 truncate">{ctrl.title}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${RESPONSE_STATUS_COLORS[resp.status]}`}>
                    {RESPONSE_STATUS_LABELS[resp.status]}
                  </span>
                  {resp.reviewStatus && (
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${REVIEW_STATUS_COLORS[resp.reviewStatus]}`}>
                      {resp.reviewStatus}
                    </span>
                  )}
                  {isLocked && <Lock size={14} className="text-amber-500" />}
                </button>

                {expanded && (
                  <div className="border-t border-gray-100 px-4 py-4 space-y-4">
                    {/* Locked banner for org writers */}
                    {showLockedBanner && (
                      <div className="flex items-center gap-2 rounded bg-amber-50 px-3 py-2 text-sm text-amber-700">
                        <Lock size={14} />
                        <span>
                          Locked — Accepted{reviewerName ? ` by ${reviewerName}` : ''}{lockedDate ? ` on ${lockedDate}` : ''}
                        </span>
                      </div>
                    )}

                    {/* Audit-level lock banner */}
                    {isAuditLocked && !isLocked && isOrgWriter && (
                      <div className="flex items-center gap-2 rounded bg-purple-50 px-3 py-2 text-sm text-purple-700">
                        <Lock size={14} /> Audit locked — {audit.status.replace('_', ' ')}
                      </div>
                    )}

                    {/* Unlock button for assessors viewing locked controls */}
                    {isLocked && isAssessor && !isAuditLocked && (
                      <div className="flex items-center justify-between rounded bg-amber-50 px-3 py-2">
                        <span className="flex items-center gap-2 text-sm text-amber-700">
                          <Lock size={14} /> This control is locked (accepted)
                        </span>
                        <button
                          onClick={() => setUnlockModal(resp)}
                          className="flex items-center gap-1 rounded-md bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-200 transition"
                        >
                          <Unlock size={12} /> Unlock
                        </button>
                      </div>
                    )}

                    <div>
                      <label className="text-xs font-medium text-gray-500 uppercase">Status</label>
                      <select
                        value={resp.status}
                        disabled={fieldsDisabled}
                        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50 disabled:text-gray-400"
                      >
                        {Object.entries(RESPONSE_STATUS_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-medium text-gray-500 uppercase">Notes</label>
                      <textarea
                        defaultValue={resp.notes || ''}
                        disabled={fieldsDisabled}
                        rows={3}
                        className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50"
                        placeholder="Add compliance notes..."
                      />
                    </div>

                    <ControlEvidenceSection
                      auditId={audit.id}
                      responseId={resp.id}
                      controlId={ctrl.id}
                      evidence={resp.evidence || []}
                      fieldsDisabled={fieldsDisabled}
                      onRefresh={onRefresh}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Unlock confirmation modal */}
      {unlockModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl">
            <div className="px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">Unlock Response</h3>
              <p className="mt-2 text-sm text-gray-600">
                Unlock <span className="font-mono font-medium">{unlockModal.control?.controlRef}</span> — {unlockModal.control?.title}?
                This will reset its review status and allow the organization to edit it again.
              </p>
              <div className="mt-4">
                <label className="text-xs font-medium text-gray-500 uppercase">Reason for unlocking</label>
                <textarea
                  value={unlockReason}
                  onChange={(e) => setUnlockReason(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                  placeholder="Explain why this response needs to be unlocked..."
                  autoFocus
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
              <Button variant="secondary" onClick={() => { setUnlockModal(null); setUnlockReason(''); }} disabled={unlockLoading}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleUnlock} disabled={unlockLoading || !unlockReason.trim()}>
                {unlockLoading ? 'Unlocking...' : 'Unlock Response'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusTransitionModal({ statusModal, auditStatus, loading, onConfirm, onCancel }) {
  if (!statusModal) return null;

  const warningKey = statusModal.to === 'under_review'
    ? 'under_review'
    : (statusModal.to === 'in_progress' && auditStatus === 'under_review')
      ? 'in_progress_from_review'
      : null;
  const warning = warningKey ? TRANSITION_WARNINGS[warningKey] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">{statusModal.label}</h3>
          <p className="mt-2 text-sm text-gray-600">
            Change audit status to &ldquo;{STATUS_LABELS[statusModal.to]}&rdquo;?
          </p>
          {warning && (
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{warning}</span>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={loading}>
            {loading ? 'Processing...' : statusModal.label}
          </Button>
        </div>
      </div>
    </div>
  );
}

function DelegatesTab({ audit, delegates, onRefresh }) {
  const [showAssign, setShowAssign] = useState(false);
  const [orgUsers, setOrgUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedSections, setSelectedSections] = useState([]);
  const [assigning, setAssigning] = useState(false);
  const [removing, setRemoving] = useState(null);

  const responses = audit.responses || [];
  const sectionMap = {};
  for (const r of responses) {
    const secId = r.control?.sectionId;
    if (secId && !sectionMap[secId]) {
      sectionMap[secId] = { id: secId, name: r.control?.sectionTitle || `Section` };
    }
  }
  const allSections = Object.values(sectionMap);

  const openAssignModal = async () => {
    setShowAssign(true);
    setLoadingUsers(true);
    try {
      const { data } = await listOrgUsers(audit.orgId, { limit: 200 });
      const rwUsers = (data.data || []).filter((u) => u.role === 'org_executive_rw');
      setOrgUsers(rwUsers);
    } catch {
      toast.error('Failed to load organization users');
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedUser || selectedSections.length === 0) return;
    setAssigning(true);
    try {
      await createDelegates(audit.id, { userId: selectedUser, sectionIds: selectedSections });
      toast.success('Delegate assigned');
      setShowAssign(false);
      setSelectedUser('');
      setSelectedSections([]);
      onRefresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to assign delegate');
    } finally {
      setAssigning(false);
    }
  };

  const handleRemove = async (delegateId) => {
    setRemoving(delegateId);
    try {
      await removeDelegate(audit.id, delegateId);
      toast.success('Delegate removed');
      onRefresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to remove delegate');
    } finally {
      setRemoving(null);
    }
  };

  const toggleSection = (secId) => {
    setSelectedSections((prev) =>
      prev.includes(secId) ? prev.filter((s) => s !== secId) : [...prev, secId]
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Section Delegates</h3>
          <p className="text-sm text-gray-500">Assign org users to specific audit sections</p>
        </div>
        <Button variant="primary" size="sm" onClick={openAssignModal}>
          <UserPlus size={14} className="mr-1" /> Assign Delegate
        </Button>
      </div>

      {delegates.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center">
          <UserCheck size={36} className="mx-auto mb-3 text-gray-300" />
          <p className="text-sm font-medium text-gray-500">No delegates assigned</p>
          <p className="mt-1 text-xs text-gray-400">Assign org users to sections so they can focus on their areas</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Section</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Assigned User</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Assigned By</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Date</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {delegates.map((d) => (
                <tr key={d.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-medium text-gray-900">
                    {d.section?.title || d.sectionId}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700">
                    <div className="flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-100 text-xs font-medium text-primary-700">
                        {(d.user?.name || d.user?.email || '?')[0].toUpperCase()}
                      </div>
                      {d.user?.name || d.user?.email}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {d.creator?.name || d.creator?.email || '—'}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {new Date(d.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => handleRemove(d.id)}
                        disabled={removing === d.id}
                        className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                        title="Remove delegate"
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

      {/* Assign delegate modal */}
      {showAssign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl">
            <div className="px-6 py-4">
              <h3 className="text-lg font-semibold text-gray-900">Assign Delegate</h3>
              <p className="mt-1 text-sm text-gray-500">
                Select a user and the sections they should be responsible for.
              </p>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">User</label>
                  {loadingUsers ? (
                    <p className="mt-1 text-sm text-gray-400">Loading users...</p>
                  ) : orgUsers.length === 0 ? (
                    <p className="mt-1 text-sm text-gray-400">No org_executive_rw users found in this organization</p>
                  ) : (
                    <select
                      value={selectedUser}
                      onChange={(e) => setSelectedUser(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    >
                      <option value="">Select a user...</option>
                      {orgUsers.map((u) => (
                        <option key={u.userId} value={u.userId}>{u.name || u.email}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-500 uppercase">Sections</label>
                  <div className="mt-1 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-gray-200 p-2">
                    {allSections.length === 0 ? (
                      <p className="py-2 text-center text-sm text-gray-400">No sections available</p>
                    ) : (
                      allSections.map((sec) => (
                        <label key={sec.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 hover:bg-gray-50">
                          <input
                            type="checkbox"
                            checked={selectedSections.includes(sec.id)}
                            onChange={() => toggleSection(sec.id)}
                            className="h-4 w-4 rounded border-gray-300 text-primary-600"
                          />
                          <span className="text-sm text-gray-700">{sec.name}</span>
                        </label>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
              <Button
                variant="secondary"
                onClick={() => { setShowAssign(false); setSelectedUser(''); setSelectedSections([]); }}
                disabled={assigning}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleAssign}
                disabled={assigning || !selectedUser || selectedSections.length === 0}
              >
                {assigning ? 'Assigning...' : 'Assign'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ControlEvidenceSection({ auditId, responseId, controlId, evidence, fieldsDisabled, onRefresh }) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewModal, setPreviewModal] = useState(null);
  const [templates, setTemplates] = useState({ platform: [], tenant: [] });
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
  const MAX_SIZE = 25 * 1024 * 1024;

  const handleFileUpload = async (file) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error('File type not allowed. Accepted: PDF, JPEG, PNG, CSV, XLSX');
      return;
    }
    if (file.size > MAX_SIZE) {
      toast.error('File exceeds 25MB limit');
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await uploadEvidence(auditId, responseId, formData);
      const result = data.data;
      if (result.scanStatus === 'scanning') {
        toast.success(`"${result.fileName}" uploaded — virus scan in progress`);
      } else {
        toast.success(`"${result.fileName}" uploaded`);
      }
      onRefresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
    e.target.value = '';
  };

  const handleDelete = async (evidenceId) => {
    try {
      await deleteEvidence(auditId, responseId, evidenceId);
      toast.success('Evidence deleted');
      onRefresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete');
    }
  };

  const handlePreview = async (item) => {
    if (item.scanStatus !== 'clean') {
      toast.error('File is not available — scan pending or failed');
      return;
    }
    try {
      const { data } = await previewEvidence(item.id);
      setPreviewModal(data.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load preview');
    }
  };

  const handleDownload = async (item) => {
    if (item.scanStatus !== 'clean') {
      toast.error('File is not available — scan pending or failed');
      return;
    }
    try {
      const { data } = await previewEvidence(item.id);
      const a = document.createElement('a');
      a.href = data.data.url;
      a.download = data.data.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to download');
    }
  };

  const loadTemplates = async () => {
    if (showTemplates) { setShowTemplates(false); return; }
    if (!controlId) return;
    setLoadingTemplates(true);
    setShowTemplates(true);
    try {
      const { data } = await getControlTemplates(controlId);
      setTemplates(data.data || { platform: [], tenant: [] });
    } catch { /* templates are optional */ }
    setLoadingTemplates(false);
  };

  const handleDownloadTemplate = async (templateId) => {
    try {
      const { data } = await downloadTemplate(templateId);
      const a = document.createElement('a');
      a.href = data.data.url;
      a.download = data.data.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to download template');
    }
  };

  const allTemplates = [...(templates.platform || []), ...(templates.tenant || [])];

  return (
    <div className="space-y-3">
      <label className="text-xs font-medium text-gray-500 uppercase">Evidence</label>

      {/* Uploaded files */}
      {evidence.length > 0 && (
        <div className="space-y-1.5">
          {evidence.map((e) => {
            const scan = SCAN_STATUS_CONFIG[e.scanStatus] || SCAN_STATUS_CONFIG.scanning;
            const ScanIcon = scan.icon;
            return (
              <div key={e.id} className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2">
                <FileText size={14} className="shrink-0 text-gray-400" />
                <span className="flex-1 truncate text-sm text-gray-700">{e.fileName}</span>
                <span className="text-xs text-gray-400">v{e.version}</span>
                <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${scan.color}`}>
                  <ScanIcon size={10} className={scan.animate ? 'animate-spin' : ''} /> {scan.label}
                </span>
                <button onClick={() => handlePreview(e)} disabled={e.scanStatus !== 'clean'} className="rounded p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30" title="Preview">
                  <Eye size={14} />
                </button>
                <button onClick={() => handleDownload(e)} disabled={e.scanStatus !== 'clean'} className="rounded p-1 text-gray-400 hover:text-gray-600 disabled:opacity-30" title="Download">
                  <Download size={14} />
                </button>
                {!fieldsDisabled && (
                  <button onClick={() => handleDelete(e.id)} className="rounded p-1 text-gray-400 hover:text-red-500" title="Delete">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Upload dropzone */}
      {!fieldsDisabled && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`relative rounded-lg border-2 border-dashed px-4 py-4 text-center transition ${
            dragOver ? 'border-primary-400 bg-primary-50' : 'border-gray-300 hover:border-gray-400'
          }`}
        >
          {uploading ? (
            <div className="space-y-2">
              <Loader2 size={20} className="mx-auto animate-spin text-primary-500" />
              <p className="text-sm text-gray-600">Uploading...</p>
              <div className="mx-auto h-1.5 w-48 overflow-hidden rounded-full bg-gray-200">
                <div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${uploadProgress}%` }} />
              </div>
            </div>
          ) : (
            <>
              <Upload size={20} className="mx-auto mb-1 text-gray-400" />
              <p className="text-sm text-gray-500">
                Drag & drop or{' '}
                <label className="cursor-pointer font-medium text-primary-600 hover:text-primary-700">
                  browse
                  <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.csv,.xlsx" onChange={handleInputChange} />
                </label>
              </p>
              <p className="mt-0.5 text-xs text-gray-400">PDF, JPEG, PNG, CSV, XLSX — max 25MB</p>
            </>
          )}
        </div>
      )}

      {fieldsDisabled && evidence.length === 0 && (
        <p className="text-xs text-gray-400">Uploads disabled while control is locked</p>
      )}

      {/* Templates */}
      {controlId && (
        <div>
          <button onClick={loadTemplates} className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700">
            {showTemplates ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            Templates
          </button>
          {showTemplates && (
            <div className="mt-1.5 space-y-1">
              {loadingTemplates ? (
                <p className="text-xs text-gray-400">Loading templates...</p>
              ) : allTemplates.length === 0 ? (
                <p className="text-xs text-gray-400">No templates available for this control</p>
              ) : (
                allTemplates.map((t) => (
                  <div key={t.id} className="flex items-center gap-2 rounded border border-gray-100 bg-gray-50 px-2 py-1.5">
                    <FileText size={12} className="shrink-0 text-gray-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-gray-700">{t.name}</p>
                      {t.description && <p className="truncate text-[10px] text-gray-400">{t.description}</p>}
                    </div>
                    <button onClick={() => handleDownloadTemplate(t.id)} className="shrink-0 rounded p-1 text-primary-600 hover:bg-primary-50" title="Download Template">
                      <Download size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Preview Modal */}
      {previewModal && (
        <PreviewModal
          url={previewModal.url}
          fileName={previewModal.fileName}
          mimeType={previewModal.mimeType}
          onClose={() => setPreviewModal(null)}
        />
      )}
    </div>
  );
}

function QueriesTab({ audit, sections, user, userOrgRole }) {
  const navigate = useNavigate();
  const [queries, setQueries] = useState([]);
  const [meta, setMeta] = useState({});
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterOverdue, setFilterOverdue] = useState(false);
  const [page, setPage] = useState(1);
  const [showRaiseModal, setShowRaiseModal] = useState(false);

  const isAssessor = user?.isPlatformAdmin || userOrgRole === 'assessment_executive';

  const fetchQueries = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (filterStatus) params.status = filterStatus;
      if (filterPriority) params.priority = filterPriority;
      if (filterOverdue) params.overdue = 'true';
      const res = await listQueries(audit.id, params);
      setQueries(res.data.data);
      setMeta(res.data.meta || {});
    } catch { /* ignore */ }
    setLoading(false);
  }, [audit.id, page, filterStatus, filterPriority, filterOverdue]);

  useEffect(() => { fetchQueries(); }, [fetchQueries]);

  const PRIORITY_COLORS = { high: 'bg-red-100 text-red-700', medium: 'bg-yellow-100 text-yellow-700', low: 'bg-green-100 text-green-700' };
  const Q_STATUS_COLORS = { open: 'bg-blue-100 text-blue-700', responded: 'bg-teal-100 text-teal-700', under_review: 'bg-purple-100 text-purple-700', closed: 'bg-gray-100 text-gray-600', escalated: 'bg-red-100 text-red-700' };

  const allControls = (sections || []).flatMap((s) =>
    (s.controls || []).map((c) => ({ id: c.id, ref: c.controlRef || c.ref, title: c.title, sectionTitle: s.title }))
  );

  return (
    <div className="space-y-4">
      {/* Filters row */}
      <div className="flex flex-wrap items-center gap-3">
        <select value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="responded">Responded</option>
          <option value="under_review">Under Review</option>
          <option value="escalated">Escalated</option>
          <option value="closed">Closed</option>
        </select>
        <select value={filterPriority} onChange={(e) => { setFilterPriority(e.target.value); setPage(1); }} className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm">
          <option value="">All Priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <label className="flex items-center gap-1.5 text-sm text-gray-600">
          <input type="checkbox" checked={filterOverdue} onChange={(e) => { setFilterOverdue(e.target.checked); setPage(1); }} className="rounded" />
          Overdue only
        </label>
        <div className="flex-1" />
        {isAssessor && (
          <Button variant="primary" size="sm" onClick={() => setShowRaiseModal(true)}>
            <MessageSquare size={14} className="mr-1" /> Raise Query
          </Button>
        )}
      </div>

      {/* Query list */}
      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading...</div>
      ) : queries.length === 0 ? (
        <div className="py-12 text-center text-gray-400">
          <MessageSquare size={48} className="mx-auto mb-3 text-gray-300" />
          <p>No queries found</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Ref</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Subject</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Priority</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">SLA</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Raised By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {queries.map((q) => {
                const isOverdue = q.slaDeadline && new Date(q.slaDeadline) < new Date() && !['closed'].includes(q.status) && q.slaRemainingSeconds == null;
                const slaText = q.slaDeadline ? formatSlaCountdown(q.slaDeadline, q.slaRemainingSeconds) : '—';
                return (
                  <tr key={q.id} className="cursor-pointer hover:bg-gray-50" onClick={() => navigate(`/queries/${q.id}`)}>
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-mono font-medium text-primary-600">{q.queryRef}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{q.subject}</td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_COLORS[q.priority]}`}>{q.priority}</span></td>
                    <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${Q_STATUS_COLORS[q.status]}`}>{q.status.replace('_', ' ')}</span></td>
                    <td className={`whitespace-nowrap px-4 py-3 text-sm ${isOverdue ? 'font-semibold text-red-600' : 'text-gray-500'}`}>{slaText}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{q.raisedByUser?.name || q.raisedByUser?.email || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-gray-500">Page {meta.page} of {meta.totalPages} ({meta.total} queries)</p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button variant="secondary" size="sm" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        </div>
      )}

      {/* Raise Query Modal */}
      {showRaiseModal && (
        <RaiseQueryModal
          auditId={audit.id}
          controls={allControls}
          onClose={() => setShowRaiseModal(false)}
          onCreated={() => { setShowRaiseModal(false); fetchQueries(); }}
        />
      )}
    </div>
  );
}

function formatSlaCountdown(deadline, remainingSeconds) {
  if (remainingSeconds != null) return `Paused (${Math.floor(remainingSeconds / 3600)}h left)`;
  const diff = new Date(deadline) - new Date();
  if (diff <= 0) {
    const overdue = Math.abs(diff);
    const h = Math.floor(overdue / 3600_000);
    return h > 24 ? `${Math.floor(h / 24)}d overdue` : `${h}h overdue`;
  }
  const h = Math.floor(diff / 3600_000);
  return h > 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : `${h}h ${Math.floor((diff % 3600_000) / 60_000)}m left`;
}

function RaiseQueryModal({ auditId, controls, onClose, onCreated }) {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('medium');
  const [controlId, setControlId] = useState('');
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [loadingTemplates, setLoadingTemplates] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await getMergedTemplates();
        const all = [...(data.data?.platform || []), ...(data.data?.tenant || [])];
        setTemplates(all);
      } catch { /* templates are optional */ }
      setLoadingTemplates(false);
    })();
  }, []);

  const handleTemplateSelect = (templateId) => {
    setSelectedTemplateId(templateId);
    if (!templateId) return;
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setSubject(tpl.subject);
    setDescription(tpl.description);
    setPriority(tpl.defaultPriority);
  };

  const clearTemplate = () => {
    setSelectedTemplateId('');
    setSubject('');
    setDescription('');
    setPriority('medium');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await createQuery(auditId, {
        subject,
        description,
        priority,
        controlId: controlId || null,
      });
      toast.success('Query raised successfully');
      onCreated();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to raise query');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl">
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4">
            <h3 className="text-lg font-semibold text-gray-900">Raise Query</h3>

            <div className="mt-4 space-y-4">
              {/* Template selector */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-700">Use Template</label>
                  {selectedTemplateId && (
                    <button type="button" onClick={clearTemplate} className="text-xs text-primary-600 hover:text-primary-700">
                      Clear Template
                    </button>
                  )}
                </div>
                {loadingTemplates ? (
                  <p className="mt-1 text-xs text-gray-400">Loading templates...</p>
                ) : templates.length === 0 ? (
                  <p className="mt-1 text-xs text-gray-400">No templates available</p>
                ) : (
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => handleTemplateSelect(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  >
                    <option value="">Select a template...</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Control</label>
                <select value={controlId} onChange={(e) => setControlId(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                  <option value="">General (no specific control)</option>
                  {controls.map((c) => (
                    <option key={c.id} value={c.id}>{c.ref} — {c.title} ({c.sectionTitle})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Subject *</label>
                <input type="text" value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={255} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="Brief description of the query" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Description *</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} required rows={4} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="Detailed query description..." />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700">Priority</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm">
                  <option value="high">High (24h SLA)</option>
                  <option value="medium">Medium (48h SLA)</option>
                  <option value="low">Low (72h SLA)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
            <Button type="button" variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={loading || !subject.trim() || !description.trim()}>
              {loading ? 'Raising...' : 'Raise Query'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TimelineTab({ audit }) {
  const events = audit.events || [];

  if (events.length === 0) {
    return <div className="py-12 text-center text-gray-400">No activity yet</div>;
  }

  return (
    <div className="max-w-2xl">
      <ol className="relative border-l border-gray-200 ml-3">
        {events.map((event) => (
          <li key={event.id} className="mb-6 ml-6">
            <span className="absolute -left-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary-100">
              <Clock size={12} className="text-primary-600" />
            </span>
            <div className="rounded-lg border border-gray-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-gray-900 capitalize">
                  {event.eventType?.replace(/_/g, ' ')}
                </h4>
                <time className="text-xs text-gray-400">
                  {new Date(event.createdAt).toLocaleString()}
                </time>
              </div>
              {event.description && (
                <p className="mt-1 text-sm text-gray-600">{event.description}</p>
              )}
              {event.creator && (
                <p className="mt-1 text-xs text-gray-400">by {event.creator.name || event.creator.email}</p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
