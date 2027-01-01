import { useSessionHeartbeat } from '../hooks/useSessionHeartbeat.js';

/**
 * Invisible component that runs the session heartbeat hook.
 * Placed inside AuthProvider so it has access to auth context.
 * @returns {null}
 */
export default function SessionHeartbeat() {
  useSessionHeartbeat();
  return null;
}
