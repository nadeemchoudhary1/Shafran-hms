import * as visitService from '../services/visitService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const list = async (req, res, next) => {
  try {
    const result = await visitService.listVisits(req.user, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getById = async (req, res, next) => {
  try {
    const visit = await visitService.getVisitById(req.user, req.params.id);
    sendSuccess(res, { data: { visit } });
  } catch (err) {
    next(err);
  }
};
