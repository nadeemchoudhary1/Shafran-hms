import { sendError } from '../utils/ApiResponse.js';

export const notFound = (req, res) => {
  sendError(res, { statusCode: 404, message: `Route not found: ${req.method} ${req.originalUrl}` });
};
