import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2, ClipboardCheck, AlertTriangle, TrendingUp,
  Users, MessageSquare, Clock, FileCheck, Eye, ListChecks,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import { useAuth } from '../../hooks/useAuth.js';
import { getPlatformAdminDashboard, getAssessorDashboard, getOrgDashboard } from '../../api/dashboard.js';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#6b7280'];
const TIER_COLORS = { high: '#10b981', medium: '#f59e0b', low: '#ef4444' };
const STATUS_COLORS = {
  draft: '#9ca3af', in_progress: '#3b82f6', paused: '#f59e0b',
  under_review: '#8b5cf6', completed: '#10b981', closed: '#6b7280',
};

/**
 * @param {{title: string, value: string|number, icon: import('react').ComponentType, color: string, subtitle?: string}} props
 */
function StatCard({ title, value, icon: Icon, color, subtitle }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-1 text-3xl font-bold text-gray-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-gray-400">{subtitle}</p>}
        </div>
        <div className={`rounded-lg p-3 ${color}`}>
          <Icon size={24} className="text-white" />
        </div>
      </div>
    </div>
  );
}

function ChartCard({ title, children, className = '' }) {
  return (
    <div className={`rounded-lg border border-gray-200 bg-white p-5 ${className}`}>
      <h3 className="mb-4 text-sm font-semibold text-gray-700">{title}</h3>
      {children}
    </div>
  );
}

function ProgressBar({ value, className = '' }) {
  return (
    <div className={`h-2 w-full rounded-full bg-gray-200 ${className}`}>
      <div
        className="h-2 rounded-full bg-primary-500 transition-all"
        style={{ width: `${Math.min(value, 100)}%` }}
      />
    </div>
  );
}

function PlatformAdminDashboard({ data }) {
  const auditStatusData = Object.entries(data.auditsByStatus || {}).map(([name, value]) => ({
    name: name.replace('_', ' '),
    value,
    fill: STATUS_COLORS[name] || COLORS[0],
  }));

  const tierData = Object.entries(data.orgsByComplianceTier || {}).map(([name, value]) => ({
    name: `${name.charAt(0).toUpperCase() + name.slice(1)} (${name === 'high' ? '>80%' : name === 'medium' ? '50-80%' : '<50%'})`,
    value,
    fill: TIER_COLORS[name],
  }));

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Organizations" value={data.totalOrgs} icon={Building2} color="bg-blue-500" subtitle={`${data.activeOrgs} active, ${data.sdfOrgs} SDF`} />
        <StatCard title="Active Audits" value={data.auditsByStatus?.in_progress || 0} icon={ClipboardCheck} color="bg-purple-500" subtitle={`${data.totalAudits} total`} />
        <StatCard title="Overdue Queries" value={data.overdueQueriesCount} icon={AlertTriangle} color="bg-red-500" subtitle={`${data.totalOpenQueries} open`} />
        <StatCard title="Avg Compliance" value={`${data.complianceScore}%`} icon={TrendingUp} color="bg-green-500" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Audits by Status">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={auditStatusData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="value" name="Audits">
                {auditStatusData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Organizations by Compliance Tier">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={tierData} cx="50%" cy="50%" outerRadius={90} innerRadius={50} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                {tierData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard title="Compliance Trend (Quarterly)">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data.complianceTrend || []}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Line type="monotone" dataKey="avgScore" name="Avg Score" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Recent Activity">
        <div className="max-h-72 space-y-3 overflow-y-auto">
          {(data.recentActivity || []).map((e) => (
            <div key={e.id} className="flex items-start gap-3 border-b border-gray-100 pb-3 last:border-0">
              <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary-400" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-gray-900">{e.description || e.eventType}</p>
                <p className="text-xs text-gray-500">{e.auditTitle} &middot; {e.createdBy}</p>
                <p className="text-xs text-gray-400">{new Date(e.createdAt).toLocaleString()}</p>
              </div>
            </div>
          ))}
          {!data.recentActivity?.length && (
            <p className="py-4 text-center text-sm text-gray-400">No recent activity</p>
          )}
        </div>
      </ChartCard>
    </>
  );
}

function AssessorDashboard({ data }) {
  const navigate = useNavigate();

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Assigned Audits" value={data.assignedAudits?.length || 0} icon={ClipboardCheck} color="bg-blue-500" />
        <StatCard title="Pending Reviews" value={data.responsesPendingReviewCount || 0} icon={FileCheck} color="bg-purple-500" subtitle={`${data.auditsNeedingReviewCount || 0} audits under review`} />
        <StatCard title="Open Queries" value={Object.values(data.openQueriesByPriority || {}).reduce((s, v) => s + v, 0)} icon={MessageSquare} color="bg-amber-500" />
        <StatCard title="Overdue Queries" value={data.overdueQueries || 0} icon={AlertTriangle} color="bg-red-500" />
      </div>

      <ChartCard title="Assigned Audits">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left font-medium text-gray-500">Audit</th>
                <th className="px-4 py-2 text-left font-medium text-gray-500">Organization</th>
                <th className="px-4 py-2 text-left font-medium text-gray-500">Status</th>
                <th className="px-4 py-2 text-left font-medium text-gray-500">Progress</th>
                <th className="px-4 py-2 text-right font-medium text-gray-500">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {(data.assignedAudits || []).map((a) => (
                <tr key={a.id} className="cursor-pointer hover:bg-gray-50" onClick={() => navigate('/audits')}>
                  <td className="px-4 py-3 font-medium text-gray-900">{a.title}</td>
                  <td className="px-4 py-3 text-gray-600">{a.orgName}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: `${STATUS_COLORS[a.status]}20`, color: STATUS_COLORS[a.status] }}>
                      {a.status?.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <ProgressBar value={a.progress} className="w-24" />
                      <span className="text-xs text-gray-500">{a.progress}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold" style={{ color: a.complianceScore > 80 ? '#10b981' : a.complianceScore >= 50 ? '#f59e0b' : '#ef4444' }}>
                    {a.complianceScore}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.assignedAudits?.length && (
            <p className="py-6 text-center text-sm text-gray-400">No assigned audits</p>
          )}
        </div>
      </ChartCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Overdue Queries">
          <div className="max-h-60 space-y-2 overflow-y-auto">
            {data.overdueQueries > 0 ? (
              <div className="rounded-lg bg-red-50 p-3">
                <div className="flex items-center gap-2 text-red-700">
                  <AlertTriangle size={16} />
                  <span className="text-sm font-medium">{data.overdueQueries} overdue queries need attention</span>
                </div>
              </div>
            ) : (
              <p className="py-4 text-center text-sm text-gray-400">No overdue queries</p>
            )}
          </div>
        </ChartCard>

        <ChartCard title="Upcoming SLA Deadlines (7 days)">
          <div className="max-h-60 space-y-2 overflow-y-auto">
            {(data.upcomingSlaDeadlines || []).map((q) => (
              <div key={q.id} className="flex items-center justify-between rounded border border-gray-100 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900">{q.subject}</p>
                  <span className={`text-xs font-medium ${q.priority === 'high' ? 'text-red-500' : q.priority === 'medium' ? 'text-amber-500' : 'text-blue-500'}`}>
                    {q.priority}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-xs text-gray-500">
                  <Clock size={12} />
                  {new Date(q.slaDeadline).toLocaleDateString()}
                </div>
              </div>
            ))}
            {!data.upcomingSlaDeadlines?.length && (
              <p className="py-4 text-center text-sm text-gray-400">No upcoming deadlines</p>
            )}
          </div>
        </ChartCard>
      </div>
    </>
  );
}

function OrgAdminDashboard({ data }) {
  const navigate = useNavigate();
  const latestAudit = data.orgAudits?.[0];
  const latestScore = latestAudit?.complianceScore || 0;

  const radarData = (data.complianceScoreBySection || []).map((s) => ({
    section: s.section.length > 20 ? s.section.slice(0, 18) + '...' : s.section,
    score: s.score,
    fullMark: 100,
  }));

  const responseStatusData = [];
  if (data.orgAudits?.length) {
    const statusCounts = {};
    for (const a of data.orgAudits) {
      statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
    }
    for (const [status, count] of Object.entries(statusCounts)) {
      responseStatusData.push({ name: status.replace('_', ' '), value: count, fill: STATUS_COLORS[status] || COLORS[0] });
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Audits" value={data.orgAudits?.length || 0} icon={ClipboardCheck} color="bg-blue-500" />
        <StatCard title="Compliance Score" value={`${latestScore}%`} icon={TrendingUp} color={latestScore > 80 ? 'bg-green-500' : latestScore >= 50 ? 'bg-amber-500' : 'bg-red-500'} subtitle="Latest audit" />
        <StatCard title="Open Queries" value={data.openQueriesCount || 0} icon={MessageSquare} color="bg-amber-500" subtitle={`${data.overdueQueriesCount || 0} overdue`} />
        <StatCard title="Pending Responses" value={data.pendingResponsesCount || 0} icon={ListChecks} color="bg-purple-500" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {radarData.length > 0 && (
          <ChartCard title="Compliance by Section">
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#e5e7eb" />
                <PolarAngleAxis dataKey="section" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar name="Score" dataKey="score" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        <ChartCard title="Audit Status Distribution">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={responseStatusData} cx="50%" cy="50%" outerRadius={90} innerRadius={50} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                {responseStatusData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {data.subOrgsSummary && data.subOrgsSummary.length > 0 && (
        <ChartCard title="Sub-Organization Compliance">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left font-medium text-gray-500">Organization</th>
                  <th className="px-4 py-2 text-left font-medium text-gray-500">Status</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-500">Latest Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {data.subOrgsSummary.map((sub) => (
                  <tr key={sub.id} className="cursor-pointer hover:bg-gray-50" onClick={() => navigate(`/organizations/${sub.id}`)}>
                    <td className="px-4 py-3 font-medium text-gray-900">{sub.name}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-medium ${sub.status === 'active' ? 'text-green-600' : 'text-gray-500'}`}>{sub.status}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold" style={{ color: sub.latestAuditScore !== null ? (sub.latestAuditScore > 80 ? '#10b981' : sub.latestAuditScore >= 50 ? '#f59e0b' : '#ef4444') : '#9ca3af' }}>
                      {sub.latestAuditScore !== null ? `${sub.latestAuditScore}%` : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      )}

      {(data.complianceTrend || []).length > 0 && (
        <ChartCard title="Compliance Trend">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data.complianceTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="auditTitle" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="score" name="Compliance Score" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      )}
    </>
  );
}

function OrgExecutiveDashboard({ data }) {
  const navigate = useNavigate();

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard title="Pending Responses" value={data.pendingResponsesCount || 0} icon={ListChecks} color="bg-purple-500" />
        <StatCard title="Open Queries" value={data.openQueriesCount || 0} icon={MessageSquare} color="bg-amber-500" subtitle={`${data.overdueQueriesCount || 0} overdue`} />
      </div>

      <ChartCard title="Audit Progress">
        <div className="space-y-4">
          {(data.orgAudits || []).filter((a) => a.status !== 'completed' && a.status !== 'closed').slice(0, 5).map((a) => (
            <div key={a.id} className="cursor-pointer rounded-lg border border-gray-100 p-3 hover:bg-gray-50" onClick={() => navigate('/audits')}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-900">{a.title}</p>
                <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-medium" style={{ backgroundColor: `${STATUS_COLORS[a.status]}20`, color: STATUS_COLORS[a.status] }}>
                  {a.status?.replace('_', ' ')}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <ProgressBar value={a.progress} className="flex-1" />
                <span className="text-xs font-medium text-gray-500">{a.progress}%</span>
              </div>
            </div>
          ))}
          {!data.orgAudits?.filter((a) => a.status !== 'completed' && a.status !== 'closed').length && (
            <p className="py-4 text-center text-sm text-gray-400">No active audits</p>
          )}
        </div>
      </ChartCard>

      {(data.overdueQueriesCount || 0) > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-2 text-red-700">
            <AlertTriangle size={18} />
            <p className="text-sm font-medium">{data.overdueQueriesCount} queries are overdue. Please respond promptly to avoid escalation.</p>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Role-based dashboard page that detects user role and renders the appropriate view.
 * @returns {JSX.Element}
 */
export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedOrgId, setSelectedOrgId] = useState('');

  const isPlatformAdmin = user?.isPlatformAdmin;
  const primaryMembership = user?.memberships?.[0];
  const isAssessor = primaryMembership?.role === 'assessment_executive';
  const isOrgAdmin = primaryMembership?.role === 'org_admin';

  const dashboardRole = isPlatformAdmin ? 'platform_admin' : isAssessor ? 'assessor' : isOrgAdmin ? 'org_admin' : 'org_executive';

  const orgId = selectedOrgId || primaryMembership?.orgId;

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let res;
      if (dashboardRole === 'platform_admin') {
        res = await getPlatformAdminDashboard();
      } else if (dashboardRole === 'assessor') {
        res = await getAssessorDashboard();
      } else if (orgId) {
        res = await getOrgDashboard(orgId);
      } else {
        setData(null);
        setLoading(false);
        return;
      }
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [dashboardRole, orgId]);

  useEffect(() => { fetchDashboard(); }, [fetchDashboard]);

  const roleLabel = isPlatformAdmin
    ? 'Platform Overview'
    : isAssessor
      ? 'Assessor Dashboard'
      : isOrgAdmin
        ? 'Organization Dashboard'
        : 'Dashboard';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{roleLabel}</h1>
          <p className="mt-1 text-sm text-gray-500">Welcome back, {user?.name || user?.email}</p>
        </div>

        {(dashboardRole === 'org_admin' || dashboardRole === 'org_executive') && user?.memberships?.length > 1 && (
          <select
            value={selectedOrgId || primaryMembership?.orgId || ''}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm"
          >
            {user.memberships.map((m) => (
              <option key={m.orgId} value={m.orgId}>{m.orgId}</option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="py-16 text-center text-gray-400">Loading dashboard...</div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-6 text-center text-sm text-red-600">{error}</div>
      ) : !data ? (
        <div className="py-16 text-center text-gray-400">No dashboard data available</div>
      ) : dashboardRole === 'platform_admin' ? (
        <PlatformAdminDashboard data={data} />
      ) : dashboardRole === 'assessor' ? (
        <AssessorDashboard data={data} />
      ) : dashboardRole === 'org_admin' ? (
        <OrgAdminDashboard data={data} />
      ) : (
        <OrgExecutiveDashboard data={data} />
      )}
    </div>
  );
}
