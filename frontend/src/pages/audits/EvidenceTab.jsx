import { useState, useEffect, useCallback } from 'react';
import {
  FileText, Download, Eye, Search, Filter, Clock, AlertTriangle,
  ShieldAlert, ShieldCheck, Loader2, ChevronDown, ChevronRight,
  RefreshCw, History, X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  listAuditEvidence, previewEvidence, getEvidenceVersions,
  downloadAllEvidence,
} from '../../api/evidence.js';
import Button from '../../components/Button.jsx';

const SCAN_STATUS_CONFIG = {
  scanning: { label: 'Scanning', color: 'bg-blue-100 text-blue-700', icon: Loader2, animate: true },
  clean: { label: 'Clean', color: 'bg-green-100 text-green-700', icon: ShieldCheck },
  infected: { label: 'Infected', color: 'bg-red-100 text-red-700', icon: ShieldAlert },
  scan_failed: { label: 'Scan Failed', color: 'bg-yellow-100 text-yellow-700', icon: AlertTriangle },
};

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function monthsAgo(dateStr) {
  const d = new Date(dateStr);
  const now = new Date();
  return (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
}

/**
 * Evidence tab for the audit workspace.
 * @param {{ auditId: string, sections: Array }} props
 */
export default function EvidenceTab({ auditId, sections }) {
  const [evidence, setEvidence] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [staleFilter, setStaleFilter] = useState(false);
  const [previewModal, setPreviewModal] = useState(null);
  const [versionsModal, setVersionsModal] = useState(null);
  const [versions, setVersions] = useState([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const fetchEvidence = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (sectionFilter) params.section_id = sectionFilter;
      if (staleFilter) params.is_stale = 'true';
      const { data } = await listAuditEvidence(auditId, params);
      setEvidence(data.data || []);
    } catch {
      toast.error('Failed to load evidence');
    } finally {
      setLoading(false);
    }
  }, [auditId, sectionFilter, staleFilter]);

  useEffect(() => { fetchEvidence(); }, [fetchEvidence]);

  const filtered = search
    ? evidence.filter((e) => e.fileName.toLowerCase().includes(search.toLowerCase()))
    : evidence;

  const handlePreview = async (item) => {
    if (item.scanStatus !== 'clean') {
      toast.error('File is not available — scan pending or failed');
      return;
    }
    try {
      const { data } = await previewEvidence(item.id);
      setPreviewModal({ ...data.data, evidenceId: item.id });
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
      triggerDownload(data.data.url, data.data.fileName);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to download');
    }
  };

  const handleVersions = async (item) => {
    setVersionsModal(item);
    setVersionsLoading(true);
    try {
      const { data } = await getEvidenceVersions(item.id);
      setVersions(data.data || []);
    } catch {
      toast.error('Failed to load version history');
      setVersionsModal(null);
    } finally {
      setVersionsLoading(false);
    }
  };

  const handleDownloadAll = async () => {
    setDownloading(true);
    try {
      const params = {};
      if (sectionFilter) params.section_id = sectionFilter;
      const { data } = await downloadAllEvidence(auditId, params);
      toast.success(data.data?.message || 'Zip generation started');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to start download');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search by filename..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-1.5 text-sm"
          />
        </div>

        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
        >
          <option value="">All Sections</option>
          {(sections || []).map((s, i) => (
            <option key={s.id} value={s.id}>Section {i + 1}</option>
          ))}
        </select>

        <label className="flex items-center gap-1.5 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={staleFilter}
            onChange={(e) => setStaleFilter(e.target.checked)}
            className="rounded"
          />
          Stale only
        </label>

        <div className="flex-1" />

        <Button variant="secondary" size="sm" onClick={fetchEvidence} disabled={loading}>
          <RefreshCw size={14} className={`mr-1 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </Button>

        <Button variant="primary" size="sm" onClick={handleDownloadAll} disabled={downloading || !evidence.length}>
          <Download size={14} className="mr-1" /> {downloading ? 'Generating...' : 'Download All'}
        </Button>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-12 text-center text-gray-400">
          <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
          Loading evidence...
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-gray-400">
          <FileText size={48} className="mx-auto mb-3 text-gray-300" />
          <p>No evidence {search || sectionFilter || staleFilter ? 'matching filters' : 'uploaded yet'}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">File Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Control</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Version</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Size</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Uploaded By</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Uploaded</th>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">Scan</th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {filtered.map((item) => {
                const scan = SCAN_STATUS_CONFIG[item.scanStatus] || SCAN_STATUS_CONFIG.scanning;
                const ScanIcon = scan.icon;
                const m = monthsAgo(item.createdAt);
                return (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileText size={16} className="shrink-0 text-gray-400" />
                        <span className="text-sm font-medium text-gray-900 truncate max-w-[200px]">{item.fileName}</span>
                        {item.isStale && (
                          <span className="group relative">
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                              <Clock size={10} /> Stale
                            </span>
                            <span className="invisible absolute bottom-full left-1/2 z-10 -translate-x-1/2 mb-1 w-48 rounded bg-gray-900 px-2 py-1.5 text-xs text-white shadow group-hover:visible">
                              Uploaded {m} months ago — consider updating
                            </span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      <span className="font-mono text-xs">{item.response?.controlId ? item.response.controlId.slice(0, 8) : '—'}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">v{item.version}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{formatFileSize(item.fileSize)}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {item.uploader?.fullName || item.uploader?.email || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${scan.color}`}>
                        <ScanIcon size={12} className={scan.animate ? 'animate-spin' : ''} />
                        {scan.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => handlePreview(item)}
                          disabled={item.scanStatus !== 'clean'}
                          className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
                          title="Preview"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => handleDownload(item)}
                          disabled={item.scanStatus !== 'clean'}
                          className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
                          title="Download"
                        >
                          <Download size={16} />
                        </button>
                        <button
                          onClick={() => handleVersions(item)}
                          className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                          title="Version History"
                        >
                          <History size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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

      {/* Version History Modal */}
      {versionsModal && (
        <VersionsModal
          fileName={versionsModal.fileName}
          versions={versions}
          loading={versionsLoading}
          onClose={() => { setVersionsModal(null); setVersions([]); }}
          onDownload={handleDownload}
        />
      )}
    </div>
  );
}

function PreviewModal({ url, fileName, mimeType, onClose }) {
  const isImage = mimeType?.startsWith('image/');
  const isPdf = mimeType === 'application/pdf';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div className="mx-4 flex h-[85vh] w-full max-w-4xl flex-col rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-3">
          <h3 className="text-sm font-semibold text-gray-900 truncate">{fileName}</h3>
          <div className="flex items-center gap-2">
            <a
              href={url}
              download={fileName}
              className="flex items-center gap-1 rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100"
            >
              <Download size={14} /> Download
            </a>
            <button onClick={onClose} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-gray-100 p-4">
          {isImage ? (
            <img src={url} alt={fileName} className="mx-auto max-h-full max-w-full object-contain" />
          ) : isPdf ? (
            <iframe src={url} className="h-full w-full rounded border-0" title={fileName} />
          ) : (
            <div className="flex h-full items-center justify-center text-gray-500">
              <div className="text-center">
                <FileText size={48} className="mx-auto mb-3 text-gray-300" />
                <p className="font-medium">Preview not available for this file type</p>
                <a
                  href={url}
                  download={fileName}
                  className="mt-2 inline-flex items-center gap-1 text-sm text-primary-600 hover:text-primary-700"
                >
                  <Download size={14} /> Download to view
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function VersionsModal({ fileName, versions, loading, onClose, onDownload }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div className="mx-4 w-full max-w-lg rounded-lg bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Version History</h3>
            <p className="text-sm text-gray-500 truncate">{fileName}</p>
          </div>
          <button onClick={onClose} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="py-8 text-center text-gray-400">
              <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
              Loading versions...
            </div>
          ) : versions.length === 0 ? (
            <p className="py-4 text-center text-sm text-gray-400">No version history found</p>
          ) : (
            <div className="space-y-3">
              {versions.map((v, i) => {
                const scan = SCAN_STATUS_CONFIG[v.scanStatus] || SCAN_STATUS_CONFIG.scanning;
                const ScanIcon = scan.icon;
                return (
                  <div key={v.id} className={`flex items-center justify-between rounded-lg border p-3 ${i === 0 ? 'border-primary-200 bg-primary-50' : 'border-gray-200'}`}>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">v{v.version}</span>
                        {i === 0 && <span className="rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-medium text-primary-700">Current</span>}
                        <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${scan.color}`}>
                          <ScanIcon size={10} className={scan.animate ? 'animate-spin' : ''} /> {scan.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {v.uploader?.fullName || v.uploader?.email || 'Unknown'} &middot; {new Date(v.createdAt).toLocaleString()} &middot; {formatFileSize(v.fileSize)}
                      </p>
                    </div>
                    <button
                      onClick={() => onDownload(v)}
                      disabled={v.scanStatus !== 'clean'}
                      className="shrink-0 rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Download this version"
                    >
                      <Download size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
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

export { PreviewModal, SCAN_STATUS_CONFIG, formatFileSize };
