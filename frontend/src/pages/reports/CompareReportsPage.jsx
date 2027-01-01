import { useState, useEffect } from 'react';
import {
  ArrowUpRight, ArrowDownRight, Minus, BarChart3, Building2, GitCompare,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import toast from 'react-hot-toast';
import { compareAudits, compareOrgs } from '../../api/comparisonReports.js';
import { listAudits } from '../../api/audits.js';
import { listOrganizations } from '../../api/organizations.js';
import { listFrameworks } from '../../api/frameworks.js';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../../components/Button.jsx';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#f97316', '#6366f1'];

const STATUS_LABELS = {
  not_started: 'Not Started',
  in_progress: 'In Progress',
  compliant: 'Compliant',
  partially_compliant: 'Partial',
  non_compliant: 'Non-Compliant',
  not_applicable: 'N/A',
};

/**
 * @returns {JSX.Element}
 */
export default function CompareReportsPage() {
  const [mode, setMode] = useState('audits');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Comparison Reports</h1>
        <p className="mt-1 text-sm text-gray-500">Compare audits or organizations side by side</p>
      </div>

      {/* Mode toggle */}
      <div className="flex gap-1 rounded-lg bg-gray-100 p-1">
        <button
          onClick={() => setMode('audits')}
          className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
            mode === 'audits' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <GitCompare size={16} /> Compare Audits
        </button>
        <button
          onClick={() => setMode('orgs')}
          className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
            mode === 'orgs' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <Building2 size={16} /> Compare Organizations
        </button>
      </div>

      {mode === 'audits' ? <CompareAuditsView /> : <CompareOrgsView />}
    </div>
  );
}

function CompareAuditsView() {
  const { user } = useAuth();
  const [orgs, setOrgs] = useState([]);
  const [selectedOrg, setSelectedOrg] = useState('');
  const [audits, setAudits] = useState([]);
  const [auditId1, setAuditId1] = useState('');
  const [auditId2, setAuditId2] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listOrganizations({ limit: 200 })
      .then(({ data }) => setOrgs(data.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedOrg) { setAudits([]); return; }
    listAudits({ organization_id: selectedOrg, limit: 100 })
      .then(({ data }) => setAudits(data.data || []))
      .catch(() => setAudits([]));
  }, [selectedOrg]);

  const handleCompare = async () => {
    if (!auditId1 || !auditId2) return toast.error('Select two audits');
    if (auditId1 === auditId2) return toast.error('Select two different audits');
    setLoading(true);
    try {
      const { data } = await compareAudits(auditId1, auditId2);
      setResult(data.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Comparison failed');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result?.sectionComparison?.map((s) => ({
    name: s.sectionRef || s.title?.slice(0, 20),
    [result.audit1.title?.slice(0, 20)]: s.score1 ?? 0,
    [result.audit2.title?.slice(0, 20)]: s.score2 ?? 0,
  })) || [];

  return (
    <div className="space-y-6">
      {/* Selectors */}
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h3 className="mb-4 text-sm font-semibold uppercase text-gray-500">Select Audits to Compare</h3>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Organization</label>
            <select
              value={selectedOrg}
              onChange={(e) => { setSelectedOrg(e.target.value); setAuditId1(''); setAuditId2(''); setResult(null); }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">Select organization...</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Audit 1 (Baseline)</label>
            <select
              value={auditId1}
              onChange={(e) => { setAuditId1(e.target.value); setResult(null); }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              disabled={!audits.length}
            >
              <option value="">Select audit...</option>
              {audits.filter((a) => a.id !== auditId2).map((a) => (
                <option key={a.id} value={a.id}>{a.title} ({a.status})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600">Audit 2 (Current)</label>
            <select
              value={auditId2}
              onChange={(e) => { setAuditId2(e.target.value); setResult(null); }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              disabled={!audits.length}
            >
              <option value="">Select audit...</option>
              {audits.filter((a) => a.id !== auditId1).map((a) => (
                <option key={a.id} value={a.id}>{a.title} ({a.status})</option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <Button variant="primary" onClick={handleCompare} disabled={loading || !auditId1 || !auditId2}>
              {loading ? 'Comparing...' : 'Compare'}
            </Button>
          </div>
        </div>
      </div>

      {/* Results */}
      {result && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <ScoreCard label={result.audit1.title} score={result.audit1.score} subtitle="Baseline" />
            <ScoreCard label={result.audit2.title} score={result.audit2.score} subtitle="Current" />
            <DeltaCard label="Overall Change" delta={result.overallDelta} />
            <div className="rounded-lg border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium uppercase text-gray-500">Controls Changed</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">{result.summary.changedControls}/{result.summary.totalControls}</p>
              <div className="mt-1 flex gap-3 text-xs">
                <span className="text-green-600">{result.summary.improved} improved</span>
                <span className="text-red-600">{result.summary.regressed} regressed</span>
              </div>
            </div>
          </div>

          {/* Bar chart */}
          {chartData.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-white p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase text-gray-500">Section Score Comparison</h3>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={chartData} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Legend />
                  <Bar dataKey={Object.keys(chartData[0])[1]} fill={COLORS[0]} radius={[4, 4, 0, 0]} />
                  <Bar dataKey={Object.keys(chartData[0])[2]} fill={COLORS[1]} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Section comparison table */}
          <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Section</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Audit 1 Score</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Audit 2 Score</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-gray-500">Change</th>
                </tr>
              </thead>
              <tbody>
                {result.sectionComparison.map((s) => (
                  <tr key={s.sectionRef} className="border-b border-gray-100">
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-gray-900">{s.sectionRef}</span>
                      <span className="ml-2 text-gray-500">{s.title}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium">{s.score1 !== null ? `${s.score1}%` : '—'}</td>
                    <td className="px-4 py-2.5 text-right font-medium">{s.score2 !== null ? `${s.score2}%` : '—'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <DeltaIndicator delta={s.delta} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Control-level changes (only changed controls) */}
          {result.controlComparison.filter((c) => c.changed).length > 0 && (
            <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
              <div className="border-b border-gray-200 bg-gray-50 px-4 py-3">
                <h3 className="text-sm font-semibold text-gray-700">Changed Controls ({result.summary.changedControls})</h3>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50/50">
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Section</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Control</th>
                    <th className="px-4 py-2.5 text-center text-xs font-semibold uppercase text-gray-500">Risk</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Audit 1</th>
                    <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-gray-500">Audit 2</th>
                    <th className="px-4 py-2.5 text-center text-xs font-semibold uppercase text-gray-500">Direction</th>
                  </tr>
                </thead>
                <tbody>
                  {result.controlComparison.filter((c) => c.changed).map((c) => (
                    <tr key={c.controlId} className="border-b border-gray-100">
                      <td className="px-4 py-2 text-gray-600">{c.section?.sectionRef || '—'}</td>
                      <td className="px-4 py-2">
                        <span className="font-medium text-gray-900">{c.controlRef}</span>
                        <span className="ml-1.5 text-gray-500">{c.title}</span>
                      </td>
                      <td className="px-4 py-2 text-center">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-bold ${
                          c.riskWeight >= 8 ? 'bg-red-100 text-red-700' :
                          c.riskWeight >= 5 ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
                        }`}>{c.riskWeight}</span>
                      </td>
                      <td className="px-4 py-2">
                        <StatusBadge status={c.audit1Status} />
                      </td>
                      <td className="px-4 py-2">
                        <StatusBadge status={c.audit2Status} />
                      </td>
                      <td className="px-4 py-2 text-center">
                        <ChangeDirection from={c.audit1Status} to={c.audit2Status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CompareOrgsView() {
  const { user } = useAuth();
  const [frameworks, setFrameworks] = useState([]);
  const [orgs, setOrgs] = useState([]);
  const [selectedFramework, setSelectedFramework] = useState('');
  const [selectedOrgs, setSelectedOrgs] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listFrameworks({ limit: 100 }).then(({ data }) => setFrameworks(data.data || [])).catch(() => {});
    listOrganizations({ limit: 200 }).then(({ data }) => setOrgs(data.data || [])).catch(() => {});
  }, []);

  const toggleOrg = (orgId) => {
    setResult(null);
    setSelectedOrgs((prev) => {
      if (prev.includes(orgId)) return prev.filter((id) => id !== orgId);
      if (prev.length >= 5) { toast.error('Maximum 5 organizations'); return prev; }
      return [...prev, orgId];
    });
  };

  const handleCompare = async () => {
    if (!selectedFramework) return toast.error('Select a framework');
    if (selectedOrgs.length < 2) return toast.error('Select at least 2 organizations');
    setLoading(true);
    try {
      const { data } = await compareOrgs(selectedFramework, selectedOrgs);
      setResult(data.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Comparison failed');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result?.sectionMatrix?.map((sec) => {
    const row = { name: sec.sectionRef || sec.title?.slice(0, 20) };
    for (const s of sec.scores) {
      row[s.orgName?.slice(0, 15)] = s.score ?? 0;
    }
    return row;
  }) || [];

  const orgKeys = result?.orgs?.map((o) => o.orgName?.slice(0, 15)) || [];

  return (
    <div className="space-y-6">
      {/* Selectors */}
      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h3 className="mb-4 text-sm font-semibold uppercase text-gray-500">Select Framework & Organizations</h3>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600">Framework</label>
              <select
                value={selectedFramework}
                onChange={(e) => { setSelectedFramework(e.target.value); setResult(null); }}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="">Select framework...</option>
                {frameworks.map((f) => (
                  <option key={f.id} value={f.id}>{f.name} v{f.version}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button variant="primary" onClick={handleCompare} disabled={loading || !selectedFramework || selectedOrgs.length < 2}>
                {loading ? 'Comparing...' : 'Compare'}
              </Button>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-gray-600">
              Organizations ({selectedOrgs.length}/5 selected)
            </label>
            <div className="flex flex-wrap gap-2">
              {orgs.map((o) => {
                const selected = selectedOrgs.includes(o.id);
                return (
                  <button
                    key={o.id}
                    onClick={() => toggleOrg(o.id)}
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${
                      selected
                        ? 'border-primary-500 bg-primary-50 font-medium text-primary-700'
                        : 'border-gray-300 text-gray-600 hover:border-gray-400'
                    }`}
                  >
                    {selected && <span className="mr-1">&#10003;</span>}
                    {o.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {result && (
        <>
          {/* Org score cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {result.orgs.map((org, i) => (
              <div key={org.orgId} className="rounded-lg border border-gray-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  <p className="truncate text-sm font-medium text-gray-900">{org.orgName}</p>
                </div>
                <p className="mt-2 text-2xl font-bold" style={{ color: COLORS[i % COLORS.length] }}>
                  {org.overallScore !== null ? `${org.overallScore}%` : '—'}
                </p>
                <p className="mt-0.5 truncate text-xs text-gray-500">
                  {org.auditTitle || 'No completed audit'}
                </p>
              </div>
            ))}
          </div>

          {/* Grouped bar chart */}
          {chartData.length > 0 && (
            <div className="rounded-lg border border-gray-200 bg-white p-6">
              <h3 className="mb-4 text-sm font-semibold uppercase text-gray-500">Section Scores by Organization</h3>
              <ResponsiveContainer width="100%" height={380}>
                <BarChart data={chartData} barGap={2} barCategoryGap="20%">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={60} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Legend />
                  {orgKeys.map((key, i) => (
                    <Bar key={key} dataKey={key} fill={COLORS[i % COLORS.length]} radius={[3, 3, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Matrix table */}
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-gray-500">Section</th>
                  {result.orgs.map((org, i) => (
                    <th key={org.orgId} className="px-4 py-3 text-right text-xs font-semibold uppercase" style={{ color: COLORS[i % COLORS.length] }}>
                      {org.orgName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.sectionMatrix.map((sec) => (
                  <tr key={sec.sectionId} className="border-b border-gray-100">
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-gray-900">{sec.sectionRef}</span>
                      <span className="ml-2 text-gray-500">{sec.title}</span>
                    </td>
                    {sec.scores.map((s, i) => {
                      const best = Math.max(...sec.scores.filter((x) => x.score !== null).map((x) => x.score));
                      const isBest = s.score !== null && s.score === best && sec.scores.filter((x) => x.score === best).length === 1;
                      return (
                        <td key={s.orgId} className={`px-4 py-2.5 text-right font-medium ${isBest ? 'text-green-600' : 'text-gray-900'}`}>
                          {s.score !== null ? `${s.score}%` : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {/* Overall row */}
                <tr className="border-t-2 border-gray-300 bg-gray-50 font-semibold">
                  <td className="px-4 py-2.5 text-gray-700">Overall Score</td>
                  {result.orgs.map((org, i) => (
                    <td key={org.orgId} className="px-4 py-2.5 text-right" style={{ color: COLORS[i % COLORS.length] }}>
                      {org.overallScore !== null ? `${org.overallScore}%` : '—'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function ScoreCard({ label, score, subtitle }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <p className="truncate text-xs font-medium uppercase text-gray-500">{subtitle}</p>
      <p className="mt-0.5 truncate text-sm font-medium text-gray-700">{label}</p>
      <p className="mt-1 text-2xl font-bold text-gray-900">{score !== null ? `${score}%` : '—'}</p>
    </div>
  );
}

function DeltaCard({ label, delta }) {
  const isPositive = delta > 0;
  const isNegative = delta < 0;
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <p className="text-xs font-medium uppercase text-gray-500">{label}</p>
      <div className="mt-1 flex items-center gap-1">
        {isPositive && <ArrowUpRight size={20} className="text-green-500" />}
        {isNegative && <ArrowDownRight size={20} className="text-red-500" />}
        {!isPositive && !isNegative && <Minus size={20} className="text-gray-400" />}
        <span className={`text-2xl font-bold ${isPositive ? 'text-green-600' : isNegative ? 'text-red-600' : 'text-gray-500'}`}>
          {isPositive ? '+' : ''}{delta}%
        </span>
      </div>
    </div>
  );
}

function DeltaIndicator({ delta }) {
  if (delta === null || delta === undefined) return <span className="text-gray-400">—</span>;
  const isPositive = delta > 0;
  const isNegative = delta < 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-sm font-medium ${
      isPositive ? 'text-green-600' : isNegative ? 'text-red-600' : 'text-gray-500'
    }`}>
      {isPositive && <ArrowUpRight size={14} />}
      {isNegative && <ArrowDownRight size={14} />}
      {!isPositive && !isNegative && <Minus size={14} />}
      {isPositive ? '+' : ''}{delta}%
    </span>
  );
}

function StatusBadge({ status }) {
  if (!status) return <span className="text-xs text-gray-400">—</span>;
  const colors = {
    compliant: 'bg-green-100 text-green-700',
    partially_compliant: 'bg-yellow-100 text-yellow-700',
    non_compliant: 'bg-red-100 text-red-700',
    not_started: 'bg-gray-100 text-gray-600',
    in_progress: 'bg-blue-100 text-blue-700',
    not_applicable: 'bg-gray-50 text-gray-500',
  };
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${colors[status] || 'bg-gray-100 text-gray-600'}`}>
      {STATUS_LABELS[status] || status}
    </span>
  );
}

const STATUS_RANK = { non_compliant: 0, not_started: 1, in_progress: 2, partially_compliant: 3, compliant: 4, not_applicable: 5 };

function ChangeDirection({ from, to }) {
  const r1 = STATUS_RANK[from] ?? -1;
  const r2 = STATUS_RANK[to] ?? -1;
  if (r2 > r1) return <ArrowUpRight size={16} className="inline text-green-500" />;
  if (r2 < r1) return <ArrowDownRight size={16} className="inline text-red-500" />;
  return <Minus size={16} className="inline text-gray-400" />;
}
