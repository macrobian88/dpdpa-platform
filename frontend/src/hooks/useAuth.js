import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext.jsx';

/**
 * Returns the current authentication state and actions.
 * @returns {{ user: object|null, loading: boolean, suspended: boolean, login: (email: string, otp: string) => Promise<object>, logout: () => Promise<void> }}
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
