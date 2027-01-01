import { useState, useEffect, useRef, useCallback } from 'react';
import { Download, FileArchive, Loader2, CheckCircle2, XCircle, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { initiateExport, getExportStatus, downloadExport } from '../../../api/organizations.js';
import { useAuth } from '../../../hooks/useAuth.js';
import ConfirmModal from '../../../components/ConfirmModal.jsx';
import Button from '../../../components/Button.jsx';

const POLL_INTERVAL_MS = 5000;

const STATUS_CONFIG = {
  pending: { label: 'Preparing...', color: 'text-yellow-600', icon: Clock, progress: 15 },
  processing: { label: 'Generating export...', color: 'text-blue-600', icon: Loader2, progress: 55 },
  completed: { label: 'Ready for download', color: 'text-green-600', icon: CheckCircle2, progress: 100 },
  failed: { label: 'Export failed', color: 'text-red-600', icon: XCircle, progress: 0 },
};

/**
 * Data & Privacy tab — org data export UI.
 * @param {{ orgId: string, org: object }} props
 * @returns {JSX.Element}
 */
export default function OrgDataPrivacyTab({ orgId, org }) {
  const { user } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [activeExport, setActiveExport] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const pollRef = useRef(null);

  const canExport = user?.isPlatformAdmin ||
    user?.memberships?.some((m) => m.orgId === orgId && m.role === 'org_admin');

  const isDeleted = org?.status === 'deleted';

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const pollStatus = useCallback(async (exportId) => {
    try {
      const { data } = await getExportStatus(orgId, exportId);
      setActiveExport(data.data);
      if (data.data.status === 'completed') {
        stopPolling();
        toast.success('Organization export is ready for download');
      } else if (data.data.status === 'failed') {
        stopPolling();
        toast.error(`Export failed: ${data.data.errorMessage || 'Unknown error'}`);
      }
    } catch {
      stopPolling();
    }
  }, [orgId, stopPolling]);

  const startPolling = useCallback((exportId) => {
    stopPolling();
    pollRef.current = setInterval(() => pollStatus(exportId), POLL_INTERVAL_MS);
  }, [pollStatus, stopPolling]);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const handleInitiate = async () => {
    setConfirmOpen(false);
    setStarting(true);
    try {
      const { data } = await initiateExport(orgId);
      const exportData = data.data;
      setActiveExport({ exportId: exportData.exportId, status: exportData.status });
      startPolling(exportData.exportId);
      toast.success('Export started');
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'EXPORT_ALREADY_ACTIVE') {
        const existing = err.response.data.data;
        setActiveExport({ exportId: existing.exportId, status: existing.status });
        startPolling(existing.exportId);
        toast('An export is already in progress', { icon: '⏳' });
      } else {
        toast.error(err.response?.data?.error || 'Failed to start export');
      }
    } finally {
      setStarting(false);
    }
  };

  const handleDownload = async () => {
    if (!activeExport?.exportId) return;
    setDownloading(true);
    try {
      const { data } = await downloadExport(orgId, activeExport.exportId);
      window.open(data.data.downloadUrl, '_blank');
    } catch (err) {
      const code = err.response?.data?.code;
      if (code === 'EXPORT_EXPIRED') {
        toast.error('Export has expired. Please generate a new one.');
        setActiveExport(null);
      } else {
        toast.error('Failed to get download link');
      }
    } finally {
      setDownloading(false);
    }
  };

  const exportActive = activeExport && ['pending', 'processing'].includes(activeExport.status);
  const statusCfg = activeExport ? STATUS_CONFIG[activeExport.status] : null;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Data Export</h2>
        <p className="mt-1 text-sm text-gray-500">
          Export all organization data as a zip archive for compliance, auditing, or portability purposes.
        </p>
      </div>

      {/* Export card */}
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <div className="flex items-start gap-4">
          <div className="rounded-lg bg-primary-50 p-3">
            <FileArchive size={24} className="text-primary-600" />
          </div>
          <div className="flex-1">
            <h3 className="font-medium text-gray-900">Export All Organization Data</h3>
            <p className="mt-1 text-sm text-gray-500">
              Includes organization profile, users and memberships, audits with evidence metadata,
              queries, and activity logs. Evidence files with clean scan status are included.
            </p>

            {/* What's included */}
            <div className="mt-4 rounded-md bg-gray-50 p-3">
              <p className="text-xs font-medium uppercase tracking-wider text-gray-500">Included in export</p>
              <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-gray-700">
                <li>Organization profile</li>
                <li>User memberships</li>
                <li>Audit records & responses</li>
                <li>Evidence metadata</li>
                <li>Data subject queries</li>
                <li>Activity logs</li>
              </ul>
            </div>

            {/* Active export progress */}
            {activeExport && statusCfg && (
              <div className="mt-4 rounded-md border border-gray-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <statusCfg.icon
                    size={18}
                    className={`${statusCfg.color} ${exportActive ? 'animate-spin' : ''}`}
                  />
                  <span className={`text-sm font-medium ${statusCfg.color}`}>{statusCfg.label}</span>
                </div>

                {/* Progress bar */}
                {exportActive && (
                  <div className="mt-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                      <div
                        className="h-full rounded-full bg-primary-500 transition-all duration-700"
                        style={{ width: `${statusCfg.progress}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-gray-400">Polling every 5 seconds...</p>
                  </div>
                )}

                {/* Completed info */}
                {activeExport.status === 'completed' && (
                  <div className="mt-3 flex items-center gap-3">
                    <Button variant="primary" onClick={handleDownload} disabled={downloading}>
                      <Download size={16} className="mr-1.5" />
                      {downloading ? 'Getting link...' : 'Download Export'}
                    </Button>
                    {activeExport.fileSize && (
                      <span className="text-xs text-gray-500">
                        {formatFileSize(activeExport.fileSize)}
                      </span>
                    )}
                    {activeExport.expiresAt && (
                      <span className="text-xs text-gray-400">
                        Expires {new Date(activeExport.expiresAt).toLocaleDateString(undefined, {
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                        })}
                      </span>
                    )}
                  </div>
                )}

                {/* Failed info */}
                {activeExport.status === 'failed' && activeExport.errorMessage && (
                  <p className="mt-2 text-sm text-red-600">{activeExport.errorMessage}</p>
                )}
              </div>
            )}

            {/* Action button */}
            <div className="mt-4">
              {canExport && !isDeleted && (
                <Button
                  variant="primary"
                  onClick={() => setConfirmOpen(true)}
                  disabled={exportActive || starting}
                >
                  {starting ? (
                    <>
                      <Loader2 size={16} className="mr-1.5 animate-spin" />
                      Starting...
                    </>
                  ) : exportActive ? (
                    'Export in progress...'
                  ) : (
                    <>
                      <FileArchive size={16} className="mr-1.5" />
                      Start Export
                    </>
                  )}
                </Button>
              )}
              {!canExport && (
                <p className="text-sm text-gray-400">
                  Only organization admins and platform admins can export data.
                </p>
              )}
              {isDeleted && canExport && (
                <p className="text-sm text-gray-400">
                  Exports are not available for deleted organizations.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation modal */}
      <ConfirmModal
        open={confirmOpen}
        title="Export Organization Data"
        message={`This will generate a zip archive containing all data for "${org?.name}". The export may take several minutes depending on data volume. The download link will expire after 24 hours and the file is auto-deleted after 7 days.`}
        confirmLabel="Start Export"
        variant="primary"
        loading={starting}
        onConfirm={handleInitiate}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

/**
 * @param {number} bytes
 * @returns {string}
 */
function formatFileSize(bytes) {
  const num = Number(bytes);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}
