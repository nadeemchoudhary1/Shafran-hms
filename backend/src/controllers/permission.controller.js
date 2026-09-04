import * as permissionService from '../services/permissionService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listCatalog = async (req, res, next) => {
  try {
    const permissions = await permissionService.listPermissionCatalog();
    sendSuccess(res, { data: { permissions } });
  } catch (err) {
    next(err);
  }
};

export const listRoles = async (req, res, next) => {
  try {
    const roles = await permissionService.listRoleDefaults();
    sendSuccess(res, { data: { roles } });
  } catch (err) {
    next(err);
  }
};

export const updateRole = async (req, res, next) => {
  try {
    const role = await permissionService.updateRoleDefaults(
      req.params.role,
      req.body.defaultPermissions,
      req.user,
    );
    sendSuccess(res, { data: { role } });
  } catch (err) {
    next(err);
  }
};
