import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, AlertTriangle, Archive } from 'lucide-react';
import toast from 'react-hot-toast';
import { getOrganization } from '../../api/organizations.js';
import OrgOverviewTab from './tabs/OrgOverviewTab.jsx';
import OrgSubOrgsTab from './tabs/OrgSubOrgsTab.jsx';
import OrgBrandingTab from './tabs/OrgBrandingTab.jsx';
import OrgUsersTab from './OrgUsersTab.jsx';
import OrgAuditsTab from './tabs/OrgAuditsTab.jsx';
import OrgSdfHistoryTab from './tabs/OrgSdfHistoryTab.jsx';
import OrgActivityLogTab from './tabs/OrgActivityLogTab.jsx';
import OrgDataPrivacyTab from './tabs/OrgDataPrivacyTab.jsx';
import OrgSettingsTab from './tabs/OrgSettingsTab.jsx';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'sub-orgs', label: 'Sub-Organizations' },
  { key: 'branding', label: 'Branding' },
  { key: 'users', label: 'Users' },
  { key: 'audits', label: 'Audits' },
  { key: 'sdf-history', label: 'SDF History' },
  { key: 'activity', label: 'Activity Log' },
  { key: 'data-privacy', label: 'Data & Privacy' },
  { key: 'settings', label: 'Settings' },
];

/**
 * Organization detail page with tabs.
 * @returns {JSX.Element}
 */
export default function OrgDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const fetchOrg = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await getOrganization(id);
      setOrg(data.data);
    } catch {
      toast.error('Failed to load organization');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchOrg();
  }, [fetchOrg]);

  if (loading) {
    return <div className="py-12 text-center text-gray-400">Loading organization...</div>;
  }

  if (!org) {
    return (
      <div className="py-12 text-center">
        <Building2 size={40} className="mx-auto text-gray-300" />
        <p className="mt-2 text-gray-500">Organization not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/organizations')} className="rounded-lg p-1.5 hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{org.name}</h1>
          <p className="text-sm text-gray-500">
            {org.industry || 'No industry'} &middot; {org.status}
            {org.isSdf && ' \u00B7 SDF'}
          </p>
        </div>
      </div>

      {/* Suspension banner */}
      {org.status === 'suspended' && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-600" />
          <div>
            <p className="text-sm font-semibold text-red-800">This organization is suspended</p>
            {org.suspendedReason && (
              <p className="mt-0.5 text-sm text-red-700">Reason: {org.suspendedReason}</p>
            )}
            {org.suspendedAt && (
              <p className="mt-0.5 text-xs text-red-600">
                Suspended on {new Date(org.suspendedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Deleted banner */}
      {org.status === 'deleted' && (
        <div className="flex items-start gap-3 rounded-lg border border-gray-300 bg-gray-50 p-4">
          <Archive size={20} className="mt-0.5 shrink-0 text-gray-500" />
          <div>
            <p className="text-sm font-semibold text-gray-800">This organization was deleted{org.deletedAt ? ` on ${new Date(org.deletedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}` : ''}</p>
            <p className="mt-0.5 text-sm text-gray-600">All data is retained for compliance purposes. This organization is read-only.</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex gap-6 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`whitespace-nowrap border-b-2 pb-3 pt-1 text-sm font-medium transition-colors ${
                activeTab === tab.key
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab content */}
      {activeTab === 'overview' && <OrgOverviewTab org={org} onUpdate={fetchOrg} onDelete={() => navigate('/organizations')} />}
      {activeTab === 'sub-orgs' && <OrgSubOrgsTab org={org} />}
      {activeTab === 'branding' && <OrgBrandingTab orgId={id} />}
      {activeTab === 'users' && <OrgUsersTab orgId={id} />}
      {activeTab === 'audits' && <OrgAuditsTab orgId={id} />}
      {activeTab === 'sdf-history' && <OrgSdfHistoryTab orgId={id} />}
      {activeTab === 'activity' && <OrgActivityLogTab orgId={id} />}
      {activeTab === 'data-privacy' && <OrgDataPrivacyTab orgId={id} org={org} />}
      {activeTab === 'settings' && <OrgSettingsTab orgId={id} />}
    </div>
  );
}
