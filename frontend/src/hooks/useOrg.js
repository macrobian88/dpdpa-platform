import { useContext } from 'react';
import { OrgContext } from '../context/OrgContext.jsx';

/**
 * Returns the current organization context.
 * @returns {{ org: object|null, loading: boolean, setOrg: Function }}
 */
export function useOrg() {
  const context = useContext(OrgContext);
  if (!context) {
    throw new Error('useOrg must be used within an OrgProvider');
  }
  return context;
}
