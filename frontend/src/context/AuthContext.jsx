import { createContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import * as authApi from '../api/auth.js';

/** @type {React.Context<AuthContextValue|null>} */
export const AuthContext = createContext(null);

const USER_STORAGE_KEY = 'dpdpa_user';

/**
 * Reads persisted user from sessionStorage (survives page refresh).
 * @returns {object|null}
 */
function loadPersistedUser() {
  try {
    const raw = sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Provides authentication state and actions to the component tree.
 * User profile is stored in state (from verify-otp response), NOT from tokens.
 * Tokens live in httpOnly cookies — frontend never reads them.
 *
 * Listens for interceptor events: auth:expired, auth:forbidden, org:suspended,
 * app:rate-limited, app:server-error.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadPersistedUser);
  const [loading, setLoading] = useState(false);
  const [suspended, setSuspended] = useState(false);

  const persistUser = useCallback((userData) => {
    setUser(userData);
    if (userData) {
      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
    } else {
      sessionStorage.removeItem(USER_STORAGE_KEY);
    }
  }, []);

  const login = useCallback(async (email, otp) => {
    const { data } = await authApi.verifyOtp(email, otp);
    persistUser(data.user);
    setSuspended(false);
    return data.user;
  }, [persistUser]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear state even if server call fails
    }
    persistUser(null);
    setSuspended(false);
  }, [persistUser]);

  useEffect(() => {
    const handleExpired = (e) => {
      persistUser(null);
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
  }, [persistUser]);

  return (
    <AuthContext.Provider
      value={{ user, loading, suspended, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
