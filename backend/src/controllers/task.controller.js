import * as taskService from '../services/taskService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listTasks = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await taskService.listTasks(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const listMyTasks = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await taskService.listMyTasks(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const getTaskById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { task: await taskService.getTaskById(req.user, req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const createTask = async (req, res, next) => {
  try {
    sendSuccess(res, { statusCode: 201, data: { task: await taskService.createTask(req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

export const updateTask = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { task: await taskService.updateTask(req.user, req.params.id, req.body) } });
  } catch (err) {
    next(err);
  }
};

export const assignTask = async (req, res, next) => {
  try {
    const task = await taskService.assignTask(req.user, req.params.id, req.body.assignedTo);
    sendSuccess(res, { data: { task } });
  } catch (err) {
    next(err);
  }
};

export const startTask = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { task: await taskService.startTask(req.user, req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const completeTask = async (req, res, next) => {
  try {
    const task = await taskService.completeTask(req.user, req.params.id, req.body.completionNote);
    sendSuccess(res, { data: { task } });
  } catch (err) {
    next(err);
  }
};

export const cancelTask = async (req, res, next) => {
  try {
    const task = await taskService.cancelTask(req.user, req.params.id, req.body.cancellationReason);
    sendSuccess(res, { data: { task } });
  } catch (err) {
    next(err);
  }
};

export const addComment = async (req, res, next) => {
  try {
    const task = await taskService.addComment(req.user, req.params.id, req.body.comment);
    sendSuccess(res, { statusCode: 201, data: { task } });
  } catch (err) {
    next(err);
  }
};

export const getTaskSummary = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await taskService.getAdminSummary() });
  } catch (err) {
    next(err);
  }
};

export const getMySummary = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await taskService.getMySummary(req.user) });
  } catch (err) {
    next(err);
  }
};

export const runDueCheck = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await taskService.runDueSoonAndOverdueCheck(req.user) });
  } catch (err) {
    next(err);
  }
};
