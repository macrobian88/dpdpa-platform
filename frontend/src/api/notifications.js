import api from './axios.js';

/** @param {object} [params] - { page, limit, isRead } */
export const listNotifications = (params) => api.get('/notifications', { params });

/** @param {string} id */
export const markNotificationRead = (id) => api.patch(`/notifications/${id}/read`);

/** Mark all notifications as read */
export const markAllRead = () => api.patch('/notifications/read-all');

/** Get unread count */
export const getUnreadCount = () => api.get('/notifications/unread-count');
