// Notifications API (Step 14I). Always scoped to the caller's own
// recipientId server-side — there is no "view another user's
// notifications" endpoint, not even for admin (confirmed in
// notificationService.js: "no admin bypass"). Notifications are never
// created from the frontend — they only ever originate from a real
// backend event (task assigned/reassigned/completed/cancelled/due-soon/
// overdue); this service is read/mark-read only.
import { api } from './client.js'

export const listMyNotifications = async ({ isRead, page = 1, limit = 20 } = {}) => {
  const { data } = await api.get('/notifications', { isRead, page, limit })
  return data // { items, page, limit, total }
}

export const getUnreadCount = async () => {
  const { data } = await api.get('/notifications/unread-count')
  return data.count
}

export const markAsRead = async (id) => {
  const { data } = await api.patch(`/notifications/${id}/read`)
  return data.notification
}

export const markAllAsRead = async () => {
  const { data } = await api.patch('/notifications/read-all')
  return data // { modifiedCount }
}
