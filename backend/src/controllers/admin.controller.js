import * as adminDashboardService from '../services/adminDashboardService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const getDashboard = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await adminDashboardService.getDashboardSummary() });
  } catch (err) {
    next(err);
  }
};
