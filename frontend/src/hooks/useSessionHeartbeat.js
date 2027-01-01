import { useEffect, useRef } from 'react';
import api from '../api/axios.js';
import { useAuth } from './useAuth.js';

const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;

/**
 * Sends a session heartbeat every 5 minutes to keep the session alive.
 * On tab focus after being hidden, checks session validity immediately.
 * On 401: dispatches auth:expired to redirect to /login.
 */
export function useSessionHeartbeat() {
  const { user } = useAuth();
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!user) return;

    const sendHeartbeat = async () => {
      try {
        await api.get('/auth/heartbeat');
      } catch (error) {
        if (error.response?.status === 401) {
          window.dispatchEvent(
            new CustomEvent('auth:expired', {
              detail: { message: 'Session expired' },
            })
          );
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeat();
      }
    };

    intervalRef.current = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(intervalRef.current);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [user]);
}
