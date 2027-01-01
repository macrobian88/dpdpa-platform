import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { formatFileSize } from '../utils/formatters.js';

/**
 * Drag-and-drop file uploader with preview and removal.
 * @param {{ onFilesSelected: (files: File[]) => void, accept?: string, maxSize?: number, multiple?: boolean }} props
 */
export default function FileUploader({
  onFilesSelected,
  accept = '.pdf,.csv,.xlsx,.jpg,.png',
  maxSize = 10 * 1024 * 1024,
  multiple = false,
}) {
  const inputRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);

  const handleFiles = (fileList) => {
    const valid = Array.from(fileList).filter((f) => f.size <= maxSize);
    setFiles(valid);
    onFilesSelected(valid);
  };

  const removeFile = (index) => {
    const updated = files.filter((_, i) => i !== index);
    setFiles(updated);
    onFilesSelected(updated);
  };

  return (
    <div>
      <div
        className={`flex cursor-pointer flex-col items-center rounded-lg border-2 border-dashed p-6 transition-colors ${
          dragActive ? 'border-primary-400 bg-primary-50' : 'border-gray-300 hover:border-gray-400'
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => { e.preventDefault(); setDragActive(false); handleFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={24} className="text-gray-400" />
        <p className="mt-2 text-sm text-gray-600">Drop files here or click to upload</p>
        <p className="text-xs text-gray-400">Max {formatFileSize(maxSize)}</p>
        <input ref={inputRef} type="file" className="hidden" accept={accept} multiple={multiple} onChange={(e) => handleFiles(e.target.files)} />
      </div>
      {files.length > 0 && (
        <ul className="mt-3 space-y-2">
          {files.map((f, i) => (
            <li key={i} className="flex items-center justify-between rounded bg-gray-50 px-3 py-2 text-sm">
              <span>{f.name} ({formatFileSize(f.size)})</span>
              <button onClick={() => removeFile(i)} className="text-gray-400 hover:text-red-500"><X size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
