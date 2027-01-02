import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import { getOrgBranding } from '../api/branding.js';

/** @type {React.Context<BrandingContextValue|null>} */
export const BrandingContext = createContext(null);

const DEFAULT_BRANDING = {
  primaryColor: '#1E40AF',
  secondaryColor: '#1E3A5F',
  logoUrl: null,
  logoPresignedUrl: null,
  faviconUrl: null,
  faviconPresignedUrl: null,
  displayName: null,
  emailHeaderText: null,
  emailFooterText: null,
};

/**
 * Convert a hex color to HSL and set CSS custom properties for the primary palette.
 * @param {string} hex
 */
function applyColorVariables(hex) {
  const root = document.documentElement.style;
  root.setProperty('--brand-primary', hex);

  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }

  const hDeg = Math.round(h * 360);
  const sPct = Math.round(s * 100);
  root.setProperty('--brand-primary-50', `hsl(${hDeg}, ${sPct}%, 97%)`);
  root.setProperty('--brand-primary-100', `hsl(${hDeg}, ${sPct}%, 93%)`);
  root.setProperty('--brand-primary-500', `hsl(${hDeg}, ${sPct}%, ${Math.round(l * 100)}%)`);
  root.setProperty('--brand-primary-600', `hsl(${hDeg}, ${sPct}%, ${Math.max(Math.round(l * 100) - 5, 10)}%)`);
  root.setProperty('--brand-primary-700', `hsl(${hDeg}, ${sPct}%, ${Math.max(Math.round(l * 100) - 12, 5)}%)`);
}

/**
 * Applies tenant-specific branding as CSS custom properties and updates the favicon.
 * Falls back to platform defaults when no tenant branding is configured.
 */
export function BrandingProvider({ children }) {
  const { user } = useAuth();
  const [branding, setBranding] = useState(DEFAULT_BRANDING);

  const applyBranding = useCallback((b) => {
    if (b.primaryColor) applyColorVariables(b.primaryColor);
    if (b.secondaryColor) {
      document.documentElement.style.setProperty('--brand-secondary', b.secondaryColor);
    }
    if (b.faviconPresignedUrl) {
      let link = document.querySelector("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = b.faviconPresignedUrl;
    }
  }, []);

  const refreshBranding = useCallback(async (orgId) => {
    try {
      const { data } = await getOrgBranding(orgId);
      const merged = { ...DEFAULT_BRANDING, ...data.data };
      setBranding(merged);
      applyBranding(merged);
    } catch {
      setBranding(DEFAULT_BRANDING);
      applyBranding(DEFAULT_BRANDING);
    }
  }, [applyBranding]);

  useEffect(() => {
    const orgId = user?.memberships?.[0]?.orgId;
    if (!orgId || user?.isPlatformAdmin) {
      setBranding(DEFAULT_BRANDING);
      applyBranding(DEFAULT_BRANDING);
      return;
    }
    refreshBranding(orgId);
  }, [user, applyBranding, refreshBranding]);

  return (
    <BrandingContext.Provider value={{ branding, setBranding, refreshBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

/** @returns {{ branding: object, setBranding: Function, refreshBranding: Function }} */
export function useBranding() {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error('useBranding must be used within BrandingProvider');
  return ctx;
}
