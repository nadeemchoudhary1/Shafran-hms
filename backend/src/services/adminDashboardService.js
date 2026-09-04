import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';

// Operational metrics only (§17/§9) — no financial or clinical detail,
// and the recent-events lists are capped small (never "unlimited audit
// history" leaking through a dashboard endpoint).
export const getDashboardSummary = async () => {
  const [totalUsers, activeUsers, disabledUsers, byRole, byDepartment, recentAdminActions, recentSecurityEvents, recentFailedLogins] =
    await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.aggregate([
        { $match: { department: { $exists: true, $ne: '' } } },
        { $group: { _id: '$department', count: { $sum: 1 } } },
      ]),
      AuditLog.find({
        action: { $in: ['CREATE_USER', 'UPDATE_USER', 'DISABLE_USER', 'ENABLE_USER', 'CHANGE_USER_ROLE', 'CHANGE_USER_PERMISSION', 'RESET_USER_PERMISSIONS', 'RESET_USER_CREDENTIALS'] },
      })
        .sort({ timestamp: -1 })
        .limit(20),
      AuditLog.find({ action: { $in: ['AUTH_LOGIN', 'AUTH_LOGIN_FAILED', 'AUTH_LOGIN_LOCKED_ACCOUNT', 'AUTH_LOGOUT'] } })
        .sort({ timestamp: -1 })
        .limit(20),
      AuditLog.find({ action: 'AUTH_LOGIN_FAILED' }).sort({ timestamp: -1 }).limit(20),
    ]);

  return {
    users: {
      total: totalUsers,
      active: activeUsers,
      disabled: disabledUsers,
      byRole: Object.fromEntries(byRole.map((r) => [r._id, r.count])),
      byDepartment: Object.fromEntries(byDepartment.map((d) => [d._id, d.count])),
    },
    recentAdminActions,
    recentSecurityEvents,
    recentFailedLogins,
  };
};
