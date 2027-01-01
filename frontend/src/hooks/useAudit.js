import { useCallback } from 'react';
import client from '../api/client.js';
import { useAuth } from './useAuth.js';

/**
 * Provides a helper to log UI-initiated audit events to the backend.
 * @returns {{ logAction: (action: string, details?: object) => Promise<void> }}
 */
export function useAudit() {
  const { user } = useAuth();

  const logAction = useCallback(
    async (action, details = {}) => {
      try {
        await client.post('/activity-logs', {
          action,
          userId: user?.id,
          details,
          timestamp: new Date().toISOString(),
        });
      } catch {
        // Audit log failure should not block the UI
      }
    },
    [user?.id]
  );

  return { logAction };
}
