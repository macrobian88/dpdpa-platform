import { createContext, useState, useCallback } from 'react';

/** @type {React.Context<NotificationContextValue|null>} */
export const NotificationContext = createContext(null);

/**
 * Provides an in-app notification queue (separate from toast).
 * Stores persistent notifications such as SLA warnings and system alerts.
 * @param {{ children: React.ReactNode }} props
 */
export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);

  /** Adds a notification to the queue. */
  const addNotification = useCallback((notification) => {
    setNotifications((prev) => [
      { id: Date.now(), timestamp: new Date().toISOString(), ...notification },
      ...prev,
    ]);
  }, []);

  /** Removes a notification by ID. */
  const removeNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  /** Clears all notifications. */
  const clearAll = useCallback(() => setNotifications([]), []);

  return (
    <NotificationContext.Provider
      value={{ notifications, addNotification, removeNotification, clearAll }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
