import { useState, useEffect, useCallback, useRef } from 'react';
import { Loader2, Upload, RotateCcw, Save, Image, Eye, Mail, ChevronDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { getOrgBranding, updateOrgBranding, uploadLogo, uploadFavicon, getEmailPreview } from '../../../api/branding.js';
import Button from '../../../components/Button.jsx';

const EMAIL_TEMPLATES = [
  { value: 'otp', label: 'OTP Verification' },
  { value: 'invitation', label: 'Invitation' },
  { value: 'query-raised', label: 'Query Raised' },
  { value: 'query-escalated', label: 'Query Escalated' },
  { value: 'audit-status', label: 'Audit Status Change' },
  { value: 'report-ready', label: 'Report Ready' },
  { value: 'digest', label: 'Notification Digest' },
];

const DEFAULTS = {
  primaryColor: '#1E40AF',
  secondaryColor: '#1E3A5F',
  displayName: '',
  emailHeaderText: '',
  emailFooterText: '',
};

/**
 * Organization branding tab — logo, favicon, colors, display name, email text.
 * @param {{ orgId: string }} props
 */
export default function OrgBrandingTab({ orgId }) {
  const [branding, setBranding] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...DEFAULTS });
  const [logoUploading, setLogoUploading] = useState(false);
  const [faviconUploading, setFaviconUploading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('otp');
  const [emailPreviewHtml, setEmailPreviewHtml] = useState('');
  const [emailPreviewLoading, setEmailPreviewLoading] = useState(false);
  const iframeRef = useRef(null);

  const fetchBranding = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getOrgBranding(orgId);
      const b = data.data || {};
      setBranding(b);
      setForm({
        primaryColor: b.primaryColor || DEFAULTS.primaryColor,
        secondaryColor: b.secondaryColor || DEFAULTS.secondaryColor,
        displayName: b.displayName || '',
        emailHeaderText: b.emailHeaderText || '',
        emailFooterText: b.emailFooterText || '',
      });
    } catch {
      toast.error('Failed to load branding');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => { fetchBranding(); }, [fetchBranding]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateOrgBranding(orgId, {
        primary_color: form.primaryColor,
        secondary_color: form.secondaryColor,
        display_name: form.displayName || null,
        email_header_text: form.emailHeaderText || null,
        email_footer_text: form.emailFooterText || null,
      });
      toast.success('Branding updated');
      fetchBranding();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setLogoUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await uploadLogo(orgId, formData);
      toast.success('Logo uploaded');
      fetchBranding();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upload failed');
    } finally {
      setLogoUploading(false);
    }
  };

  const handleFaviconUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setFaviconUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      await uploadFavicon(orgId, formData);
      toast.success('Favicon uploaded');
      fetchBranding();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Upload failed');
    } finally {
      setFaviconUploading(false);
    }
  };

  const resetField = (field) => {
    setForm((prev) => ({ ...prev, [field]: DEFAULTS[field] }));
  };

  const fetchEmailPreview = useCallback(async (template) => {
    setEmailPreviewLoading(true);
    try {
      const { data: html } = await getEmailPreview(orgId, template);
      setEmailPreviewHtml(html);
    } catch {
      setEmailPreviewHtml('<p style="padding:24px;color:#666;">Failed to load email preview.</p>');
    } finally {
      setEmailPreviewLoading(false);
    }
  }, [orgId]);

  const handleTemplateChange = (template) => {
    setSelectedTemplate(template);
    fetchEmailPreview(template);
  };

  useEffect(() => {
    if (iframeRef.current && emailPreviewHtml) {
      const doc = iframeRef.current.contentDocument;
      doc.open();
      doc.write(emailPreviewHtml);
      doc.close();
    }
  }, [emailPreviewHtml]);

  if (loading) {
    return (
      <div className="py-12 text-center text-gray-400">
        <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
        Loading branding...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Organization Branding</h2>
          <p className="text-sm text-gray-500">Customize your organization's visual identity</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setShowPreview(!showPreview)}>
            <Eye size={14} className="mr-1" /> {showPreview ? 'Hide' : 'Show'} Preview
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 size={14} className="mr-1 animate-spin" /> : <Save size={14} className="mr-1" />}
            Save Changes
          </Button>
        </div>
      </div>

      <div className={`grid gap-8 ${showPreview ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {/* Form */}
        <div className="space-y-6">
          {/* Logo */}
          <div className="rounded-lg border border-gray-200 p-4">
            <h3 className="text-sm font-medium text-gray-700">Logo</h3>
            <p className="mt-0.5 text-xs text-gray-400">PNG, JPEG, or SVG — max 2MB</p>
            <div className="mt-3 flex items-center gap-4">
              {branding?.logoPresignedUrl ? (
                <div className="flex items-center gap-3">
                  <img src={branding.logoPresignedUrl} alt="Current logo" className="h-12 w-auto rounded border border-gray-200 bg-white object-contain p-1" />
                  <span className="text-xs text-green-600">Uploaded</span>
                </div>
              ) : (
                <div className="flex h-12 w-24 items-center justify-center rounded border border-dashed border-gray-300 bg-gray-50">
                  <Image size={20} className="text-gray-300" />
                </div>
              )}
              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
                  {logoUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  {logoUploading ? 'Uploading...' : 'Upload Logo'}
                </span>
                <input type="file" className="hidden" accept="image/png,image/jpeg,image/svg+xml" onChange={handleLogoUpload} disabled={logoUploading} />
              </label>
            </div>
          </div>

          {/* Favicon */}
          <div className="rounded-lg border border-gray-200 p-4">
            <h3 className="text-sm font-medium text-gray-700">Favicon</h3>
            <p className="mt-0.5 text-xs text-gray-400">ICO, PNG, or SVG — max 2MB</p>
            <div className="mt-3 flex items-center gap-4">
              {branding?.faviconPresignedUrl ? (
                <div className="flex items-center gap-3">
                  <img src={branding.faviconPresignedUrl} alt="Current favicon" className="h-8 w-8 rounded border border-gray-200 bg-white object-contain p-0.5" />
                  <span className="text-xs text-green-600">Uploaded</span>
                </div>
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded border border-dashed border-gray-300 bg-gray-50">
                  <Image size={14} className="text-gray-300" />
                </div>
              )}
              <label className="cursor-pointer">
                <span className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
                  {faviconUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  {faviconUploading ? 'Uploading...' : 'Upload Favicon'}
                </span>
                <input type="file" className="hidden" accept="image/png,image/svg+xml,image/x-icon,image/vnd.microsoft.icon" onChange={handleFaviconUpload} disabled={faviconUploading} />
              </label>
            </div>
          </div>

          {/* Colors */}
          <div className="rounded-lg border border-gray-200 p-4">
            <h3 className="text-sm font-medium text-gray-700">Brand Colors</h3>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-500">Primary Color</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={form.primaryColor}
                    onChange={(e) => setForm((prev) => ({ ...prev, primaryColor: e.target.value }))}
                    className="h-8 w-10 cursor-pointer rounded border border-gray-300"
                  />
                  <input
                    type="text"
                    value={form.primaryColor}
                    onChange={(e) => setForm((prev) => ({ ...prev, primaryColor: e.target.value }))}
                    className="w-24 rounded border border-gray-300 px-2 py-1 font-mono text-xs"
                    maxLength={7}
                  />
                  <button onClick={() => resetField('primaryColor')} className="rounded p-1 text-gray-400 hover:text-amber-600" title="Reset to default">
                    <RotateCcw size={12} />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500">Secondary Color</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={form.secondaryColor}
                    onChange={(e) => setForm((prev) => ({ ...prev, secondaryColor: e.target.value }))}
                    className="h-8 w-10 cursor-pointer rounded border border-gray-300"
                  />
                  <input
                    type="text"
                    value={form.secondaryColor}
                    onChange={(e) => setForm((prev) => ({ ...prev, secondaryColor: e.target.value }))}
                    className="w-24 rounded border border-gray-300 px-2 py-1 font-mono text-xs"
                    maxLength={7}
                  />
                  <button onClick={() => resetField('secondaryColor')} className="rounded p-1 text-gray-400 hover:text-amber-600" title="Reset to default">
                    <RotateCcw size={12} />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Display Name */}
          <div className="rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-gray-700">Display Name</h3>
              <button onClick={() => resetField('displayName')} className="rounded p-1 text-gray-400 hover:text-amber-600" title="Reset to default">
                <RotateCcw size={12} />
              </button>
            </div>
            <p className="mt-0.5 text-xs text-gray-400">Shown in the header instead of the organization name</p>
            <input
              type="text"
              value={form.displayName}
              onChange={(e) => setForm((prev) => ({ ...prev, displayName: e.target.value }))}
              placeholder="Organization display name"
              className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              maxLength={255}
            />
          </div>

          {/* Email Branding */}
          <div className="rounded-lg border border-gray-200 p-4">
            <h3 className="text-sm font-medium text-gray-700">Email Branding</h3>
            <p className="mt-0.5 text-xs text-gray-400">Custom text for email notifications</p>
            <div className="mt-3 space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-gray-500">Header Text</label>
                  <button onClick={() => resetField('emailHeaderText')} className="rounded p-0.5 text-gray-400 hover:text-amber-600">
                    <RotateCcw size={10} />
                  </button>
                </div>
                <textarea
                  value={form.emailHeaderText}
                  onChange={(e) => setForm((prev) => ({ ...prev, emailHeaderText: e.target.value }))}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Custom email header text..."
                  maxLength={2000}
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-gray-500">Footer Text</label>
                  <button onClick={() => resetField('emailFooterText')} className="rounded p-0.5 text-gray-400 hover:text-amber-600">
                    <RotateCcw size={10} />
                  </button>
                </div>
                <textarea
                  value={form.emailFooterText}
                  onChange={(e) => setForm((prev) => ({ ...prev, emailFooterText: e.target.value }))}
                  rows={2}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  placeholder="Custom email footer text..."
                  maxLength={2000}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Live Preview Panel */}
        {showPreview && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-gray-700">Live Preview</h3>

            {/* Header preview */}
            <div className="overflow-hidden rounded-lg border border-gray-200">
              <div className="flex h-12 items-center justify-between border-b px-4" style={{ backgroundColor: form.primaryColor }}>
                <div className="flex items-center gap-2">
                  {branding?.logoPresignedUrl && (
                    <img src={branding.logoPresignedUrl} alt="Logo" className="h-6 w-auto object-contain" />
                  )}
                  <span className="text-sm font-semibold text-white">{form.displayName || 'Organization Name'}</span>
                </div>
                <div className="flex gap-2">
                  <div className="h-3 w-16 rounded bg-white/30" />
                  <div className="h-3 w-16 rounded bg-white/30" />
                </div>
              </div>
              <div className="bg-gray-50 p-4">
                <div className="space-y-2">
                  <div className="h-3 w-3/4 rounded bg-gray-200" />
                  <div className="h-3 w-1/2 rounded bg-gray-200" />
                </div>
                <div className="mt-4 flex gap-2">
                  <button className="rounded px-3 py-1.5 text-xs font-medium text-white" style={{ backgroundColor: form.primaryColor }}>
                    Primary Button
                  </button>
                  <button className="rounded border px-3 py-1.5 text-xs font-medium" style={{ borderColor: form.secondaryColor, color: form.secondaryColor }}>
                    Secondary Button
                  </button>
                </div>
              </div>
            </div>

            {/* Email preview */}
            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
              <div className="px-4 py-3 text-center" style={{ backgroundColor: form.primaryColor }}>
                {branding?.logoPresignedUrl && (
                  <img src={branding.logoPresignedUrl} alt="Logo" className="mx-auto mb-1 h-8 w-auto object-contain" />
                )}
                <p className="text-xs font-medium text-white">{form.emailHeaderText || 'Email Header Text'}</p>
              </div>
              <div className="px-4 py-4">
                <div className="space-y-2">
                  <div className="h-2.5 w-full rounded bg-gray-100" />
                  <div className="h-2.5 w-5/6 rounded bg-gray-100" />
                  <div className="h-2.5 w-4/6 rounded bg-gray-100" />
                </div>
                <div className="mt-3">
                  <button className="rounded px-4 py-1.5 text-xs font-medium text-white" style={{ backgroundColor: form.primaryColor }}>
                    View Details
                  </button>
                </div>
              </div>
              <div className="border-t border-gray-100 px-4 py-2 text-center" style={{ backgroundColor: form.secondaryColor + '10' }}>
                <p className="text-[10px] text-gray-500">{form.emailFooterText || 'Email Footer Text'}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Email Template Preview */}
      <div className="rounded-lg border border-gray-200 p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail size={18} className="text-gray-500" />
            <h3 className="text-base font-semibold text-gray-900">Email Template Preview</h3>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs font-medium text-gray-500">Template:</label>
            <div className="relative">
              <select
                value={selectedTemplate}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="appearance-none rounded-lg border border-gray-300 bg-white py-1.5 pl-3 pr-8 text-sm font-medium text-gray-700 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                {EMAIL_TEMPLATES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" />
            </div>
            <Button variant="ghost" size="sm" onClick={() => fetchEmailPreview(selectedTemplate)} disabled={emailPreviewLoading}>
              {emailPreviewLoading ? <Loader2 size={14} className="animate-spin" /> : 'Refresh'}
            </Button>
          </div>
        </div>

        <div className="mt-4">
          {emailPreviewHtml ? (
            <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
              <iframe
                ref={iframeRef}
                title="Email Preview"
                sandbox="allow-same-origin"
                className="h-[600px] w-full border-0"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gray-300 bg-gray-50 py-16">
              <Mail size={32} className="mb-2 text-gray-300" />
              <p className="text-sm text-gray-500">Select a template and click Refresh to preview</p>
              <Button variant="ghost" size="sm" className="mt-3" onClick={() => fetchEmailPreview(selectedTemplate)}>
                Load Preview
              </Button>
            </div>
          )}
        </div>

        <p className="mt-3 text-xs text-gray-400">
          These templates are used for all system emails sent to your organization's users.
          Base templates can be edited by the platform administrator.
        </p>
      </div>
    </div>
  );
}
