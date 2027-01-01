import { FileText } from 'lucide-react';

/**
 * Activity log tab placeholder — shows org-scoped changes once the activity log API is wired.
 * @param {{ orgId: string }} props
 */
export default function OrgActivityLogTab({ orgId }) {
  return (
    <div className="py-12 text-center">
      <FileText size={40} className="mx-auto text-gray-300" />
      <h3 className="mt-3 text-base font-semibold text-gray-900">Activity Log</h3>
      <p className="mt-1 text-sm text-gray-500">
        Org-scoped activity logs will appear here once the activity logging service is implemented.
      </p>
    </div>
  );
}
