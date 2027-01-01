import { useState, useRef } from 'react';
import { Upload, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { importFramework, confirmImport } from '../../api/frameworks.js';
import Button from '../../components/Button.jsx';

/**
 * @param {{ open: boolean, frameworkId: string, onClose: () => void, onImported: () => void }} props
 * @returns {JSX.Element|null}
 */
export default function ImportControlsModal({ open, frameworkId, onClose, onImported }) {
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [validating, setValidating] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState(null);

  if (!open) return null;

  const reset = () => {
    setFile(null);
    setResult(null);
    setValidating(false);
    setConfirming(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleFile = (f) => {
    if (!f) return;
    if (!f.name.endsWith('.csv')) {
      toast.error('Only CSV files are accepted');
      return;
    }
    setFile(f);
    setResult(null);
  };

  const handleValidate = async () => {
    if (!file) return;
    setValidating(true);
    try {
      const { data } = await importFramework(frameworkId, file);
      setResult(data.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Validation failed');
    } finally {
      setValidating(false);
    }
  };

  const handleConfirm = async () => {
    if (!result?.importId) return;
    setConfirming(true);
    try {
      const { data } = await confirmImport(frameworkId, result.importId);
      toast.success(data.data.message || 'Import complete');
      handleClose();
      onImported();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Import failed');
    } finally {
      setConfirming(false);
    }
  };

  const hasErrors = result && result.errorCount > 0;
  const isValid = result && result.errorCount === 0 && result.totalRows > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-2xl rounded-lg bg-white shadow-xl">
        <div className="border-b border-gray-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">Import Controls from CSV</h3>
          <p className="mt-1 text-sm text-gray-500">Upload a CSV file with controls to add or update in this framework.</p>
        </div>

        <div className="space-y-4 px-6 py-4">
          {/* Dropzone */}
          {!result && (
            <div
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); handleFile(e.dataTransfer.files[0]); }}
              className="flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed border-gray-300 p-8 transition-colors hover:border-primary-400 hover:bg-primary-50/50"
            >
              <Upload size={32} className="text-gray-400" />
              {file ? (
                <div className="text-center">
                  <p className="font-medium text-gray-700">{file.name}</p>
                  <p className="text-sm text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-sm font-medium text-gray-700">Drop CSV file here or click to browse</p>
                  <p className="text-xs text-gray-400">Max 5 MB, .csv only</p>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => handleFile(e.target.files[0])}
              />
            </div>
          )}

          {/* Validation result */}
          {result && (
            <div className="space-y-3">
              {isValid && (
                <div className="flex items-center gap-2 rounded-lg bg-green-50 px-4 py-3 text-green-800">
                  <CheckCircle size={18} />
                  <span className="font-medium">{result.validCount} controls ready to import</span>
                </div>
              )}

              {hasErrors && (
                <>
                  <div className="flex items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-red-800">
                    <XCircle size={18} />
                    <span className="font-medium">{result.errorCount} validation errors found</span>
                  </div>

                  <div className="max-h-60 overflow-auto rounded-lg border border-red-200">
                    <table className="min-w-full divide-y divide-red-100 text-sm">
                      <thead className="bg-red-50">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-medium text-red-700">Row</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-red-700">Field</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-red-700">Error</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-red-50 bg-white">
                        {result.errors.map((err, i) => (
                          <tr key={i}>
                            <td className="px-3 py-1.5 font-mono text-xs text-gray-600">{err.row}</td>
                            <td className="px-3 py-1.5 font-mono text-xs text-gray-600">{err.field}</td>
                            <td className="px-3 py-1.5 text-red-700">{err.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {result.errors.length >= 100 && (
                    <p className="text-xs text-gray-500">Showing first 100 errors. Fix these and re-upload.</p>
                  )}
                </>
              )}

              {result.totalRows === 0 && (
                <div className="flex items-center gap-2 rounded-lg bg-yellow-50 px-4 py-3 text-yellow-800">
                  <AlertTriangle size={18} />
                  <span>The CSV file contains no data rows.</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={handleClose} disabled={validating || confirming}>
            Cancel
          </Button>

          {result && (
            <Button variant="secondary" onClick={reset} disabled={validating || confirming}>
              Upload Different File
            </Button>
          )}

          {!result && file && (
            <Button onClick={handleValidate} disabled={validating}>
              {validating ? 'Validating...' : 'Validate CSV'}
            </Button>
          )}

          {isValid && (
            <Button onClick={handleConfirm} disabled={confirming}>
              {confirming ? 'Importing...' : 'Confirm Import'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
