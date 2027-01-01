import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getUnreadCount } from '../api/notifications.js';
import { useAuth } from '../hooks/useAuth.js';

/** @type {React.Context<NotificationContextValue|null>} */
export const NotificationContext = createContext(null);

/**
 * Provides server-polled unread notification count (every 60s)
 * and a local in-app notification queue for SLA warnings / system alerts.
 * @param {{ children: React.ReactNode }} props
 */
export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);

  const refreshCount = useCallback(async () => {
    try {
      const res = await getUnreadCount();
      setUnreadCount(res.data.data?.count || 0);
    } catch { /* ignore when not authenticated */ }
  }, []);

  useEffect(() => {
    if (!user) return;
    refreshCount();
    const interval = setInterval(refreshCount, 60_000);
    return () => clearInterval(interval);
  }, [user, refreshCount]);

  const decrementCount = useCallback(() => {
    setUnreadCount((c) => Math.max(0, c - 1));
  }, []);

  const resetCount = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const addNotification = useCallback((notification) => {
    setNotifications((prev) => [
      { id: Date.now(), timestamp: new Date().toISOString(), ...notification },
      ...prev,
    ]);
  }, []);

  const removeNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const clearAll = useCallback(() => setNotifications([]), []);

  return (
    <NotificationContext.Provider
      value={{
        unreadCount, refreshCount, decrementCount, resetCount,
        notifications, addNotification, removeNotification, clearAll,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

/** @returns {NotificationContextValue} */
export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}
