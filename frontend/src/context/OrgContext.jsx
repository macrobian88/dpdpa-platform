import { createContext, useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth.js';
import client from '../api/client.js';

/** @type {React.Context<OrgContextValue|null>} */
export const OrgContext = createContext(null);

/**
 * Provides the current organization's data to the component tree.
 * Fetches org details once the user is authenticated.
 * @param {{ children: React.ReactNode }} props
 */
export function OrgProvider({ children }) {
  const { user } = useAuth();
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.org_id) {
      setOrg(null);
      setLoading(false);
      return;
    }

    const fetchOrg = async () => {
      try {
        const { data } = await client.get(`/organizations/${user.org_id}`);
        setOrg(data);
      } catch {
        setOrg(null);
      } finally {
        setLoading(false);
      }
    };

    fetchOrg();
  }, [user?.org_id]);

  return (
    <OrgContext.Provider value={{ org, loading, setOrg }}>
      {children}
    </OrgContext.Provider>
  );
}
