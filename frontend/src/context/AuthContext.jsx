import { createContext, useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import * as authApi from '../api/auth.js';

/** @type {React.Context<AuthContextValue|null>} */
export const AuthContext = createContext(null);

const USER_STORAGE_KEY = 'dpdpa_user';
const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;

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
 * Includes session heartbeat (every 5 min) and tab-focus revalidation.
 *
 * @param {{ children: React.ReactNode }} props
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadPersistedUser);
  const [loading, setLoading] = useState(false);
  const [suspended, setSuspended] = useState(false);
  const heartbeatTimer = useRef(null);

  const persistUser = useCallback((userData) => {
    setUser(userData);
    if (userData) {
      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(userData));
    } else {
      sessionStorage.removeItem(USER_STORAGE_KEY);
    }
  }, []);

  const clearSession = useCallback((message) => {
    persistUser(null);
    setSuspended(false);
    if (message) toast.error(message);
  }, [persistUser]);

  const sendHeartbeat = useCallback(async () => {
    if (!sessionStorage.getItem(USER_STORAGE_KEY)) return;
    try {
      await authApi.heartbeat();
    } catch (err) {
      if (err.response?.status === 401) {
        clearSession('Session expired due to inactivity');
      }
    }
  }, [clearSession]);

  useEffect(() => {
    if (!user) {
      if (heartbeatTimer.current) clearInterval(heartbeatTimer.current);
      return;
    }

    heartbeatTimer.current = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(heartbeatTimer.current);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, sendHeartbeat]);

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
      clearSession(e.detail?.message || 'Session expired — please log in again');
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
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{ user, loading, suspended, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
