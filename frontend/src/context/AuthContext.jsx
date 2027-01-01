import { createContext, useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import * as authApi from '../api/auth.js';

/** @type {React.Context<AuthContextValue|null>} */
export const AuthContext = createContext(null);

/**
 * Provides authentication state and actions to the component tree.
 * Fetches the current user on mount.
 * Listens for interceptor events: auth:expired, auth:forbidden, org:suspended,
 * app:rate-limited, app:server-error.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [suspended, setSuspended] = useState(false);

  const fetchUser = useCallback(async () => {
    try {
      const { data } = await authApi.getMe();
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  useEffect(() => {
    const handleExpired = (e) => {
      setUser(null);
      const message = e.detail?.message || 'Session expired — please log in again';
      toast.error(message);
    };

    const handleForbidden = (e) => {
      toast.error(e.detail?.message || "You don't have permission");
    };

    const handleSuspended = () => {
      setSuspended(true);
      toast.error('Organization is suspended — actions are disabled');
    };

    const handleRateLimited = (e) => {
      toast.error(e.detail?.message || 'Too many requests, please slow down');
    };

    const handleServerError = (e) => {
      const correlationId = e.detail?.correlationId;
      const msg = correlationId
        ? `Something went wrong (ref: ${correlationId})`
        : 'Something went wrong';
      toast.error(msg);
    };

    window.addEventListener('auth:expired', handleExpired);
    window.addEventListener('auth:forbidden', handleForbidden);
    window.addEventListener('org:suspended', handleSuspended);
    window.addEventListener('app:rate-limited', handleRateLimited);
    window.addEventListener('app:server-error', handleServerError);

    return () => {
      window.removeEventListener('auth:expired', handleExpired);
      window.removeEventListener('auth:forbidden', handleForbidden);
      window.removeEventListener('org:suspended', handleSuspended);
      window.removeEventListener('app:rate-limited', handleRateLimited);
      window.removeEventListener('app:server-error', handleServerError);
    };
  }, []);

  const login = async (credentials) => {
    const { data } = await authApi.login(credentials);
    setUser(data.user);
    setSuspended(false);
    return data;
  };

  const logout = async () => {
    await authApi.logout();
    setUser(null);
    setSuspended(false);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, suspended, login, logout, refreshUser: fetchUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}
