import * as userService from '../services/userService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const list = async (req, res, next) => {
  try {
    const result = await userService.listUsers(req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getById = async (req, res, next) => {
  try {
    const user = await userService.getUserById(req.params.id);
    sendSuccess(res, { data: { user } });
  } catch (err) {
    next(err);
  }
};

export const create = async (req, res, next) => {
  try {
    const user = await userService.createUser(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { user } });
  } catch (err) {
    next(err);
  }
};

export const update = async (req, res, next) => {
  try {
    const user = await userService.updateUser(req.params.id, req.body, req.user);
    sendSuccess(res, { data: { user } });
  } catch (err) {
    next(err);
  }
};

export const updateStatus = async (req, res, next) => {
  try {
    const user = await userService.updateUserStatus(req.params.id, req.body.isActive, req.user);
    sendSuccess(res, { data: { user } });
  } catch (err) {
    next(err);
  }
};

export const updateRole = async (req, res, next) => {
  try {
    const user = await userService.updateUserRole(req.params.id, req.body.role, req.user);
    sendSuccess(res, { data: { user } });
  } catch (err) {
    next(err);
  }
};

export const updatePermissions = async (req, res, next) => {
  try {
    const user = await userService.updateUserPermissions(req.params.id, req.body, req.user);
    sendSuccess(res, { data: { user } });
  } catch (err) {
    next(err);
  }
};

export const resetPermissions = async (req, res, next) => {
  try {
    const user = await userService.resetUserPermissions(req.params.id, req.user);
    sendSuccess(res, { data: { user } });
  } catch (err) {
    next(err);
  }
};

export const resetCredentials = async (req, res, next) => {
  try {
    const result = await userService.resetUserCredentials(req.params.id, req.user);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};
