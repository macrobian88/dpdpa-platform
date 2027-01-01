import { Palette } from 'lucide-react';

/**
 * Branding tab placeholder — logo, colors, favicon managed in Story 12.2.
 * @param {{ orgId: string }} props
 */
export default function OrgBrandingTab({ orgId }) {
  return (
    <div className="py-12 text-center">
      <Palette size={40} className="mx-auto text-gray-300" />
      <h3 className="mt-3 text-base font-semibold text-gray-900">Branding</h3>
      <p className="mt-1 text-sm text-gray-500">
        Logo, colors, and favicon customization will be available in Story 12.2 (White-Label Branding).
      </p>
    </div>
  );
}
