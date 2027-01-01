import { createContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import client from '../api/client.js';

/** @type {React.Context<BrandingContextValue|null>} */
export const BrandingContext = createContext(null);

const DEFAULT_BRANDING = {
  primaryColor: '#3b82f6',
  logoUrl: null,
  faviconUrl: null,
  appName: 'DPDPA Platform',
  fontFamily: 'Inter, system-ui, sans-serif',
};

/**
 * Applies tenant-specific branding as CSS custom properties on :root.
 * Falls back to platform defaults when no tenant branding is configured.
 * @param {{ children: React.ReactNode }} props
 */
export function BrandingProvider({ children }) {
  const { user } = useAuth();
  const [branding, setBranding] = useState(DEFAULT_BRANDING);

  const applyBranding = useCallback((b) => {
    const root = document.documentElement.style;
    if (b.primaryColor) {
      root.setProperty('--color-primary-500', b.primaryColor);
    }
    if (b.fontFamily) {
      root.setProperty('--font-family', b.fontFamily);
    }
    if (b.faviconUrl) {
      const link = document.querySelector("link[rel~='icon']") || document.createElement('link');
      link.rel = 'icon';
      link.href = b.faviconUrl;
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    if (!user?.org_id) {
      applyBranding(DEFAULT_BRANDING);
      return;
    }

    const fetchBranding = async () => {
      try {
        const { data } = await client.get(`/organizations/${user.org_id}/branding`);
        const merged = { ...DEFAULT_BRANDING, ...data };
        setBranding(merged);
        applyBranding(merged);
      } catch {
        applyBranding(DEFAULT_BRANDING);
      }
    };

    fetchBranding();
  }, [user?.org_id, applyBranding]);

  return (
    <BrandingContext.Provider value={{ branding, setBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}
