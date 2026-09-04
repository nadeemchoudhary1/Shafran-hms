import * as notificationService from '../services/notificationService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listMyNotifications = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await notificationService.listMyNotifications(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const getUnreadCount = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { count: await notificationService.getUnreadCount(req.user) } });
  } catch (err) {
    next(err);
  }
};

export const markAsRead = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { notification: await notificationService.markAsRead(req.user, req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const markAllAsRead = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await notificationService.markAllAsRead(req.user) });
  } catch (err) {
    next(err);
  }
};
