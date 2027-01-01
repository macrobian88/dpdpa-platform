import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Building2, Search, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import { listOrganizations } from '../../api/organizations.js';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../../components/Button.jsx';
import Pagination from '../../components/Pagination.jsx';

const STATUS_COLORS = {
  active: 'bg-green-100 text-green-800',
  suspended: 'bg-red-100 text-red-800',
  inactive: 'bg-gray-100 text-gray-600',
  deleted: 'bg-gray-200 text-gray-500',
};

const INDUSTRY_OPTIONS = [
  'Technology', 'Finance', 'Healthcare', 'Education', 'Manufacturing',
  'Retail', 'Telecom', 'Government', 'Legal', 'Other',
];

/**
 * Organization list page at /organizations.
 * @returns {JSX.Element}
 */
export default function OrganizationsListPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [orgs, setOrgs] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');

  const page = parseInt(searchParams.get('page'), 10) || 1;
  const industry = searchParams.get('industry') || '';
  const isSdf = searchParams.get('is_sdf') || '';
  const status = searchParams.get('status') || '';
  const includeDeleted = searchParams.get('include_deleted') === 'true';

  const fetchOrgs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (searchParams.get('search')) params.search = searchParams.get('search');
      if (industry) params.industry = industry;
      if (isSdf) params.is_sdf = isSdf;
      if (status) params.status = status;
      if (includeDeleted) params.include_deleted = 'true';

      const { data } = await listOrganizations(params);
      setOrgs(data.data);
      setMeta(data.meta);
    } catch {
      toast.error('Failed to load organizations');
    } finally {
      setLoading(false);
    }
  }, [page, industry, isSdf, status, includeDeleted, searchParams]);

  useEffect(() => {
    fetchOrgs();
  }, [fetchOrgs]);

  const updateFilter = (key, value) => {
    const params = new URLSearchParams(searchParams);
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set('page', '1');
    setSearchParams(params);
  };

  const handleSearch = () => {
    updateFilter('search', search.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Organizations</h1>
          <p className="mt-1 text-sm text-gray-500">{meta.total} organization{meta.total !== 1 ? 's' : ''}</p>
        </div>
        {user?.isPlatformAdmin && (
          <Link to="/organizations/new">
            <Button size="sm">
              <Plus size={14} className="mr-1" />
              Add Organization
            </Button>
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search organizations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            onBlur={handleSearch}
            className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
          />
        </div>
        <select
          value={industry}
          onChange={(e) => updateFilter('industry', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Industries</option>
          {INDUSTRY_OPTIONS.map((i) => (
            <option key={i} value={i}>{i}</option>
          ))}
        </select>
        <select
          value={isSdf}
          onChange={(e) => updateFilter('is_sdf', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">SDF: All</option>
          <option value="true">SDF Only</option>
          <option value="false">Non-SDF</option>
        </select>
        <select
          value={status}
          onChange={(e) => updateFilter('status', e.target.value)}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="inactive">Inactive</option>
          {user?.isPlatformAdmin && <option value="deleted">Deleted</option>}
        </select>
        {user?.isPlatformAdmin && (
          <label className="flex items-center gap-1.5 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={includeDeleted}
              onChange={(e) => updateFilter('include_deleted', e.target.checked ? 'true' : '')}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            Include deleted
          </label>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-12 text-center text-gray-400">Loading...</div>
      ) : orgs.length === 0 ? (
        <div className="py-12 text-center">
          <Building2 size={40} className="mx-auto text-gray-300" />
          <p className="mt-2 text-sm text-gray-500">No organizations found</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase text-gray-500">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Industry</th>
                <th className="px-4 py-3 text-center">SDF</th>
                <th className="px-4 py-3 text-center">Sub-Orgs</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orgs.map((org) => (
                <tr key={org.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <Link to={`/organizations/${org.id}`} className="font-medium text-primary-600 hover:underline">
                      {org.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{org.industry || '—'}</td>
                  <td className="px-4 py-3 text-center">
                    {org.isSdf && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        <Shield size={10} /> SDF
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-600">{org.subOrgCount ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[org.status] || ''}`}>
                      {org.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination page={meta.page} totalPages={meta.totalPages} onPageChange={(p) => updateFilter('page', String(p))} />
        </div>
      )}
    </div>
  );
}
