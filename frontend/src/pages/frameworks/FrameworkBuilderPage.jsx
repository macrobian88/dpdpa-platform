import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowLeft, Plus, GripVertical, Trash2, ChevronDown, ChevronRight,
  Send, Copy, Shield, AlertTriangle, Edit3, MoveRight, X,
  Download, Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  getFramework, updateFramework, cloneFramework, publishFramework, archiveFramework,
  createSection, updateSection, deleteSection,
  createControl, updateControl, deleteControl, moveControl,
  createQuestion, updateQuestion, deleteQuestion,
  exportFramework, exportTemplate,
} from '../../api/frameworks.js';
import ImportControlsModal from './ImportControlsModal.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../../components/Button.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';

const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'yes_no', label: 'Yes / No' },
  { value: 'file_upload', label: 'File Upload' },
  { value: 'date', label: 'Date' },
  { value: 'number', label: 'Number' },
  { value: 'multi_choice', label: 'Multiple Choice' },
  { value: 'multi_select', label: 'Multi Select' },
];

const RESPONSE_TYPES = [
  { value: 'simple_status', label: 'Simple Status' },
  { value: 'detailed_questionnaire', label: 'Detailed Questionnaire' },
];

/* ─── Sortable wrappers ─── */

function SortableSectionItem({ section, isSelected, onClick, isDraft }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: section.id, disabled: !isDraft });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={onClick}
      className={`group flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
        isSelected ? 'bg-primary-50 text-primary-700 font-medium' : 'text-gray-700 hover:bg-gray-50'
      }`}
    >
      {isDraft && (
        <span {...attributes} {...listeners} className="cursor-grab text-gray-300 hover:text-gray-500">
          <GripVertical size={14} />
        </span>
      )}
      <span className="flex-1 truncate">{section.title || 'Untitled Section'}</span>
      {section.isSdfOnly && <Shield size={12} className="shrink-0 text-amber-500" title="SDF Only" />}
    </div>
  );
}

function SortableControlCard({ control, isDraft, onExpand, isExpanded, sections, onUpdate, onDelete, onMove, onQuestionChange }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: control.id, disabled: !isDraft });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div ref={setNodeRef} style={style} className="rounded-lg border border-gray-200 bg-white">
      {/* Header */}
      <div
        className="flex cursor-pointer items-center gap-2 px-4 py-3"
        onClick={() => onExpand(control.id)}
      >
        {isDraft && (
          <span {...attributes} {...listeners} className="cursor-grab text-gray-300 hover:text-gray-500" onClick={(e) => e.stopPropagation()}>
            <GripVertical size={14} />
          </span>
        )}
        {isExpanded ? <ChevronDown size={16} className="text-gray-400" /> : <ChevronRight size={16} className="text-gray-400" />}
        <span className="font-mono text-xs text-gray-400">{control.controlRef || '—'}</span>
        <span className="flex-1 text-sm font-medium text-gray-800">{control.title || 'Untitled Control'}</span>
        {control.isSdfOnly && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-700">SDF</span>}
        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500">
          {control.responseType === 'detailed_questionnaire' ? 'Questionnaire' : 'Status'}
        </span>
        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-600" title="Risk Weight">
          W{control.riskWeight ?? 5}
        </span>
      </div>

      {/* Expanded content */}
      {isExpanded && (
        <ControlEditor
          control={control}
          isDraft={isDraft}
          sections={sections}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onMove={onMove}
          onQuestionChange={onQuestionChange}
        />
      )}
    </div>
  );
}

/* ─── Control inline editor ─── */

function ControlEditor({ control, isDraft, sections, onUpdate, onDelete, onMove, onQuestionChange }) {
  const [form, setForm] = useState({
    controlRef: control.controlRef || '',
    title: control.title || '',
    description: control.description || '',
    guidance: control.guidance || '',
    legalReference: control.legalReference || '',
    responseType: control.responseType || 'simple_status',
    riskWeight: control.riskWeight ?? 5,
    isSdfOnly: control.isSdfOnly || false,
  });
  const [dirty, setDirty] = useState(false);
  const [moveTarget, setMoveTarget] = useState('');

  const set = (k) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [k]: val }));
    setDirty(true);
  };

  const save = async () => {
    await onUpdate(control.id, { ...form, riskWeight: parseInt(form.riskWeight, 10) });
    setDirty(false);
  };

  return (
    <div className="space-y-4 border-t border-gray-100 px-4 pb-4 pt-3">
      {isDraft && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Control Ref" value={form.controlRef} onChange={set('controlRef')} placeholder="e.g. CTRL-01" />
            <Field label="Title" value={form.title} onChange={set('title')} />
          </div>
          <Field label="Description" value={form.description} onChange={set('description')} multiline />
          <Field label="Guidance" value={form.guidance} onChange={set('guidance')} multiline />
          <Field label="Legal Reference" value={form.legalReference} onChange={set('legalReference')} />
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-500">Response Type</label>
              <select value={form.responseType} onChange={set('responseType')} className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm">
                {RESPONSE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500">Risk Weight (1-10)</label>
              <input type="number" min={1} max={10} value={form.riskWeight} onChange={set('riskWeight')} className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm" />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={form.isSdfOnly} onChange={set('isSdfOnly')} className="rounded border-gray-300" />
                SDF Only
              </label>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {dirty && <Button size="sm" onClick={save}>Save Changes</Button>}
            <button onClick={() => setMoveTarget(moveTarget ? '' : '__open')} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100">
              <MoveRight size={14} /> Move
            </button>
            <button onClick={() => onDelete(control.id)} className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-red-500 hover:bg-red-50">
              <Trash2 size={14} /> Delete
            </button>
          </div>
          {moveTarget && (
            <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3">
              <span className="text-xs text-gray-500">Move to:</span>
              <select
                value={moveTarget === '__open' ? '' : moveTarget}
                onChange={(e) => setMoveTarget(e.target.value)}
                className="rounded border border-gray-300 px-2 py-1 text-sm"
              >
                <option value="">Select section...</option>
                {sections.filter((s) => s.id !== control.sectionId).map((s) => (
                  <option key={s.id} value={s.id}>{s.title}</option>
                ))}
              </select>
              <Button size="sm" disabled={!moveTarget || moveTarget === '__open'} onClick={() => { onMove(control.id, moveTarget); setMoveTarget(''); }}>
                Move
              </Button>
            </div>
          )}
        </>
      )}

      {/* Questions sub-panel */}
      {form.responseType === 'detailed_questionnaire' && (
        <QuestionsPanel controlId={control.id} questions={control.questions || []} isDraft={isDraft} onQuestionChange={onQuestionChange} />
      )}
    </div>
  );
}

/* ─── Questions sub-panel ─── */

function QuestionsPanel({ controlId, questions, isDraft, onQuestionChange }) {
  const [adding, setAdding] = useState(false);
  const [newQ, setNewQ] = useState({ questionText: '', fieldType: 'text', isRequired: false, options: [] });
  const [optionText, setOptionText] = useState('');

  const addOption = () => {
    if (optionText.trim()) {
      setNewQ((q) => ({ ...q, options: [...q.options, optionText.trim()] }));
      setOptionText('');
    }
  };

  const removeOption = (idx) => setNewQ((q) => ({ ...q, options: q.options.filter((_, i) => i !== idx) }));

  const handleAdd = async () => {
    const payload = { ...newQ, displayOrder: questions.length + 1 };
    if (!['multi_choice', 'multi_select'].includes(payload.fieldType)) delete payload.options;
    await onQuestionChange('add', controlId, null, payload);
    setNewQ({ questionText: '', fieldType: 'text', isRequired: false, options: [] });
    setAdding(false);
  };

  const handleDelete = (questionId) => onQuestionChange('delete', controlId, questionId);

  const needsOptions = ['multi_choice', 'multi_select'].includes(newQ.fieldType);

  return (
    <div className="space-y-2 rounded-lg bg-gray-50 p-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold uppercase text-gray-500">Questions ({questions.length})</h4>
        {isDraft && !adding && (
          <button onClick={() => setAdding(true)} className="inline-flex items-center gap-1 text-xs text-primary-600 hover:underline">
            <Plus size={12} /> Add
          </button>
        )}
      </div>

      {questions.map((q, i) => (
        <div key={q.id} className="flex items-start gap-2 rounded bg-white px-3 py-2 text-sm">
          <span className="shrink-0 font-mono text-xs text-gray-400">{i + 1}.</span>
          <div className="flex-1">
            <div className="text-gray-800">{q.questionText}</div>
            <div className="mt-0.5 flex gap-2 text-xs text-gray-400">
              <span>{FIELD_TYPES.find((f) => f.value === q.fieldType)?.label ?? q.fieldType}</span>
              {q.isRequired && <span className="text-red-400">Required</span>}
              {q.options?.length > 0 && <span>{q.options.length} options</span>}
            </div>
          </div>
          {isDraft && (
            <button onClick={() => handleDelete(q.id)} className="shrink-0 text-gray-300 hover:text-red-500">
              <Trash2 size={14} />
            </button>
          )}
        </div>
      ))}

      {adding && (
        <div className="space-y-2 rounded bg-white p-3">
          <Field label="Question" value={newQ.questionText} onChange={(e) => setNewQ((q) => ({ ...q, questionText: e.target.value }))} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-500">Field Type</label>
              <select
                value={newQ.fieldType}
                onChange={(e) => setNewQ((q) => ({ ...q, fieldType: e.target.value, options: [] }))}
                className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
              >
                {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={newQ.isRequired} onChange={(e) => setNewQ((q) => ({ ...q, isRequired: e.target.checked }))} className="rounded border-gray-300" />
                Required
              </label>
            </div>
          </div>
          {needsOptions && (
            <div>
              <label className="block text-xs font-medium text-gray-500">Options</label>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {newQ.options.map((opt, i) => (
                  <span key={i} className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 text-xs">
                    {opt}
                    <button onClick={() => removeOption(i)} className="text-gray-400 hover:text-red-500"><X size={10} /></button>
                  </span>
                ))}
              </div>
              <div className="mt-1 flex gap-2">
                <input
                  value={optionText}
                  onChange={(e) => setOptionText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addOption())}
                  className="w-full rounded border border-gray-300 px-2 py-1 text-sm"
                  placeholder="Type and press Enter"
                />
                <Button size="sm" variant="secondary" onClick={addOption}>Add</Button>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button size="sm" variant="secondary" onClick={() => setAdding(false)}>Cancel</Button>
            <Button size="sm" onClick={handleAdd} disabled={!newQ.questionText}>Add Question</Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Shared field ─── */

function Field({ label, value, onChange, placeholder, multiline }) {
  const cls = 'mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500';
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500">{label}</label>
      {multiline
        ? <textarea rows={2} value={value} onChange={onChange} placeholder={placeholder} className={cls} />
        : <input value={value} onChange={onChange} placeholder={placeholder} className={cls} />
      }
    </div>
  );
}

/* ═══ Main Page ═══ */

/**
 * @returns {JSX.Element}
 */
export default function FrameworkBuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPlatformAdmin = user?.isPlatformAdmin;

  const [framework, setFramework] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSectionId, setSelectedSectionId] = useState(null);
  const [expandedControlId, setExpandedControlId] = useState(null);
  const [editingSection, setEditingSection] = useState(null);
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [publishModal, setPublishModal] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [importModal, setImportModal] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const isDraft = framework?.status === 'draft';

  const reload = useCallback(async () => {
    try {
      const { data } = await getFramework(id);
      const fw = data.data;
      setFramework(fw);
      if (!selectedSectionId && fw.sections?.length) setSelectedSectionId(fw.sections[0].id);
    } catch {
      toast.error('Failed to load framework');
    } finally {
      setLoading(false);
    }
  }, [id, selectedSectionId]);

  useEffect(() => { reload(); }, [id]);

  const sections = framework?.sections || [];
  const currentSection = sections.find((s) => s.id === selectedSectionId);
  const controls = currentSection?.controls || [];

  /* ─── Section CRUD ─── */

  const handleAddSection = async () => {
    if (!newSectionTitle.trim()) return;
    try {
      await createSection(id, { title: newSectionTitle.trim(), displayOrder: sections.length + 1 });
      setNewSectionTitle('');
      setAddingSection(false);
      await reload();
    } catch {
      toast.error('Failed to add section');
    }
  };

  const handleUpdateSection = async (sectionId, payload) => {
    try {
      await updateSection(id, sectionId, payload);
      await reload();
    } catch {
      toast.error('Failed to update section');
    }
  };

  const handleDeleteSection = async (sectionId) => {
    if (!confirm('Delete this section and all its controls?')) return;
    try {
      await deleteSection(id, sectionId);
      if (selectedSectionId === sectionId) setSelectedSectionId(sections.find((s) => s.id !== sectionId)?.id || null);
      await reload();
    } catch {
      toast.error('Failed to delete section');
    }
  };

  const handleSectionDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = sections.findIndex((s) => s.id === active.id);
    const newIdx = sections.findIndex((s) => s.id === over.id);
    const reordered = arrayMove(sections, oldIdx, newIdx);
    setFramework((fw) => ({ ...fw, sections: reordered }));
    for (let i = 0; i < reordered.length; i++) {
      if (reordered[i].displayOrder !== i + 1) {
        await updateSection(id, reordered[i].id, { displayOrder: i + 1 }).catch(() => {});
      }
    }
  };

  /* ─── Control CRUD ─── */

  const handleAddControl = async () => {
    if (!currentSection) return;
    try {
      await createControl(currentSection.id, { title: 'New Control', displayOrder: controls.length + 1, responseType: 'simple_status', riskWeight: 5 });
      await reload();
    } catch {
      toast.error('Failed to add control');
    }
  };

  const handleUpdateControl = async (controlId, payload) => {
    if (!currentSection) return;
    try {
      await updateControl(currentSection.id, controlId, payload);
      await reload();
      toast.success('Control saved');
    } catch {
      toast.error('Failed to update control');
    }
  };

  const handleDeleteControl = async (controlId) => {
    if (!currentSection || !confirm('Delete this control?')) return;
    try {
      await deleteControl(currentSection.id, controlId);
      if (expandedControlId === controlId) setExpandedControlId(null);
      await reload();
    } catch {
      toast.error('Failed to delete control');
    }
  };

  const handleMoveControl = async (controlId, targetSectionId) => {
    try {
      await moveControl(controlId, { targetSectionId });
      await reload();
      toast.success('Control moved');
    } catch {
      toast.error('Failed to move control');
    }
  };

  const handleControlDragEnd = async (event) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !currentSection) return;
    const oldIdx = controls.findIndex((c) => c.id === active.id);
    const newIdx = controls.findIndex((c) => c.id === over.id);
    const reordered = arrayMove(controls, oldIdx, newIdx);
    setFramework((fw) => ({
      ...fw,
      sections: fw.sections.map((s) => s.id === currentSection.id ? { ...s, controls: reordered } : s),
    }));
    for (let i = 0; i < reordered.length; i++) {
      if (reordered[i].displayOrder !== i + 1) {
        await updateControl(currentSection.id, reordered[i].id, { displayOrder: i + 1 }).catch(() => {});
      }
    }
  };

  /* ─── Question CRUD ─── */

  const handleQuestionChange = async (action, controlId, questionId, payload) => {
    try {
      if (action === 'add') await createQuestion(controlId, payload);
      else if (action === 'update') await updateQuestion(controlId, questionId, payload);
      else if (action === 'delete') await deleteQuestion(controlId, questionId);
      await reload();
    } catch {
      toast.error(`Failed to ${action} question`);
    }
  };

  /* ─── Framework actions ─── */

  const handleClone = async () => {
    const version = prompt('New version label:', framework.version ? `${framework.version.split('.')[0]}.${parseInt(framework.version.split('.')[1] || '0', 10) + 1}` : '2.0');
    if (!version) return;
    try {
      const { data } = await cloneFramework(id, { version });
      toast.success(`Cloned as v${version}`);
      navigate(`/frameworks/${data.data.id}`);
    } catch {
      toast.error('Failed to clone');
    }
  };

  const handlePublish = async () => {
    setPublishLoading(true);
    try {
      await publishFramework(id);
      toast.success('Framework published');
      setPublishModal(false);
      await reload();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to publish');
    } finally {
      setPublishLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!confirm('Archive this framework?')) return;
    try {
      await archiveFramework(id);
      toast.success('Framework archived');
      await reload();
    } catch {
      toast.error('Failed to archive');
    }
  };

  const triggerDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async () => {
    try {
      const { data } = await exportFramework(id);
      triggerDownload(data, `${framework.name.replace(/[^a-zA-Z0-9]/g, '_')}_v${framework.version}.csv`);
    } catch {
      toast.error('Failed to export');
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const { data } = await exportTemplate(id);
      triggerDownload(data, 'framework_import_template.csv');
    } catch {
      toast.error('Failed to download template');
    }
  };

  if (loading) return <div className="py-12 text-center text-gray-400">Loading...</div>;
  if (!framework) return <div className="py-12 text-center text-gray-400">Framework not found</div>;

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/frameworks')} className="text-gray-400 hover:text-gray-600">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-lg font-bold text-gray-900">{framework.name}</h1>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>v{framework.version}</span>
              <span className={`rounded-full px-2 py-0.5 font-medium ${
                framework.status === 'draft' ? 'bg-yellow-100 text-yellow-800' :
                framework.status === 'published' ? 'bg-green-100 text-green-800' :
                'bg-gray-100 text-gray-600'
              }`}>{framework.status}</span>
              {framework.type && <span className="text-gray-400">| {framework.type}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Export/Import — any authenticated user can export; import requires platform_admin + draft */}
          <Button size="sm" variant="secondary" onClick={handleExport}>
            <Download size={14} className="mr-1" /> Export
          </Button>
          {isPlatformAdmin && (
            <>
              <div className="relative group">
                <Button size="sm" variant="secondary" onClick={handleDownloadTemplate} disabled={!isDraft}>
                  <Download size={14} className="mr-1" /> Template
                </Button>
                {!isDraft && (
                  <span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    Clone to a new draft version to edit
                  </span>
                )}
              </div>
              <div className="relative group">
                <Button size="sm" variant="secondary" onClick={() => setImportModal(true)} disabled={!isDraft}>
                  <Upload size={14} className="mr-1" /> Import
                </Button>
                {!isDraft && (
                  <span className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity">
                    Clone to a new draft version to edit
                  </span>
                )}
              </div>
              <div className="mx-1 h-5 w-px bg-gray-300" />
              <Button size="sm" variant="secondary" onClick={handleClone}>
                <Copy size={14} className="mr-1" /> Clone
              </Button>
              {isDraft && (
                <Button size="sm" onClick={() => setPublishModal(true)}>
                  <Send size={14} className="mr-1" /> Publish
                </Button>
              )}
              {framework.status !== 'archived' && (
                <Button size="sm" variant="ghost" onClick={handleArchive}>
                  Archive
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {!isDraft && (
        <div className="flex items-center gap-2 bg-amber-50 px-6 py-2 text-sm text-amber-700">
          <AlertTriangle size={14} />
          This framework is {framework.status} and cannot be edited. Clone it to make changes.
        </div>
      )}

      {/* Builder */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar: sections */}
        <div className="w-64 shrink-0 overflow-y-auto border-r border-gray-200 bg-gray-50 p-3">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase text-gray-500">Sections</h3>
            {isDraft && isPlatformAdmin && (
              <button onClick={() => setAddingSection(true)} className="text-primary-600 hover:text-primary-700">
                <Plus size={16} />
              </button>
            )}
          </div>

          {addingSection && (
            <div className="mb-2 flex gap-1">
              <input
                autoFocus
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddSection()}
                className="w-full rounded border border-gray-300 px-2 py-1 text-sm"
                placeholder="Section title"
              />
              <Button size="sm" onClick={handleAddSection} disabled={!newSectionTitle.trim()}>OK</Button>
              <button onClick={() => { setAddingSection(false); setNewSectionTitle(''); }} className="text-gray-400">
                <X size={14} />
              </button>
            </div>
          )}

          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleSectionDragEnd}>
            <SortableContext items={sections.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              {sections.map((s) => (
                <div key={s.id} className="group relative">
                  <SortableSectionItem
                    section={s}
                    isSelected={s.id === selectedSectionId}
                    onClick={() => { setSelectedSectionId(s.id); setExpandedControlId(null); }}
                    isDraft={isDraft}
                  />
                  {isDraft && isPlatformAdmin && s.id === selectedSectionId && (
                    <div className="absolute right-1 top-1 flex gap-0.5 opacity-0 group-hover:opacity-100">
                      <button
                        onClick={(e) => { e.stopPropagation(); setEditingSection(s); }}
                        className="rounded p-1 text-gray-300 hover:bg-gray-200 hover:text-gray-600"
                      >
                        <Edit3 size={12} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteSection(s.id); }}
                        className="rounded p-1 text-gray-300 hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </SortableContext>
          </DndContext>

          {sections.length === 0 && !addingSection && (
            <p className="py-4 text-center text-xs text-gray-400">No sections yet</p>
          )}
        </div>

        {/* Main: controls */}
        <div className="flex-1 overflow-y-auto p-6">
          {currentSection ? (
            <>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-gray-800">{currentSection.title}</h2>
                  {currentSection.description && <p className="text-sm text-gray-500">{currentSection.description}</p>}
                  {currentSection.isSdfOnly && (
                    <span className="mt-1 inline-block rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">SDF Only</span>
                  )}
                </div>
                {isDraft && isPlatformAdmin && (
                  <Button size="sm" variant="secondary" onClick={handleAddControl}>
                    <Plus size={14} className="mr-1" /> Add Control
                  </Button>
                )}
              </div>

              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleControlDragEnd}>
                <SortableContext items={controls.map((c) => c.id)} strategy={verticalListSortingStrategy}>
                  <div className="space-y-3">
                    {controls.map((c) => (
                      <SortableControlCard
                        key={c.id}
                        control={c}
                        isDraft={isDraft && isPlatformAdmin}
                        onExpand={(cid) => setExpandedControlId(expandedControlId === cid ? null : cid)}
                        isExpanded={expandedControlId === c.id}
                        sections={sections}
                        onUpdate={handleUpdateControl}
                        onDelete={handleDeleteControl}
                        onMove={handleMoveControl}
                        onQuestionChange={handleQuestionChange}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              {controls.length === 0 && (
                <p className="py-8 text-center text-sm text-gray-400">No controls in this section</p>
              )}
            </>
          ) : (
            <p className="py-12 text-center text-gray-400">Select a section from the sidebar</p>
          )}
        </div>
      </div>

      {/* Section edit modal */}
      {editingSection && (
        <SectionEditModal
          section={editingSection}
          onSave={(payload) => { handleUpdateSection(editingSection.id, payload); setEditingSection(null); }}
          onClose={() => setEditingSection(null)}
        />
      )}

      <ConfirmModal
        open={publishModal}
        title="Publish Framework"
        message={`Publish "${framework.name}" v${framework.version}? Once published, the framework cannot be edited — only cloned to a new version.`}
        confirmLabel="Publish"
        variant="primary"
        loading={publishLoading}
        onConfirm={handlePublish}
        onCancel={() => setPublishModal(false)}
      />

      <ImportControlsModal
        open={importModal}
        frameworkId={id}
        onClose={() => setImportModal(false)}
        onImported={reload}
      />
    </div>
  );
}

/* ─── Section edit modal ─── */

function SectionEditModal({ section, onSave, onClose }) {
  const [form, setForm] = useState({
    title: section.title || '',
    description: section.description || '',
    isSdfOnly: section.isSdfOnly || false,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="space-y-4 px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">Edit Section</h3>
          <Field label="Title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          <Field label="Description" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} multiline />
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              checked={form.isSdfOnly}
              onChange={(e) => setForm((f) => ({ ...f, isSdfOnly: e.target.checked }))}
              className="rounded border-gray-300"
            />
            SDF Only
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-gray-200 px-6 py-4">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave(form)} disabled={!form.title.trim()}>Save</Button>
        </div>
      </div>
    </div>
  );
}
