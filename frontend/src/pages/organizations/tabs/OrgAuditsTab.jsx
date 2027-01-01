import { ClipboardList } from 'lucide-react';

/**
 * Audits list tab placeholder — will list org-scoped audits when audit backend is built.
 * @param {{ orgId: string }} props
 */
export default function OrgAuditsTab({ orgId }) {
  return (
    <div className="py-12 text-center">
      <ClipboardList size={40} className="mx-auto text-gray-300" />
      <h3 className="mt-3 text-base font-semibold text-gray-900">Audits</h3>
      <p className="mt-1 text-sm text-gray-500">
        Organization audits will appear here once the audit module is implemented.
      </p>
    </div>
  );
}
