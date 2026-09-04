import { getDbState } from '../config/db.js';
import { sendSuccess } from '../utils/ApiResponse.js';

const DB_STATES = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };

export const getHealth = (req, res) => {
  sendSuccess(res, {
    data: {
      message: 'Shafran HMS API is running',
      uptime: process.uptime(),
      database: DB_STATES[getDbState()] || 'unknown',
    },
  });
};
