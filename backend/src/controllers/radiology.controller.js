import * as radiologyService from '../services/radiologyService.js';
import * as radiologyStudyCatalogService from '../services/radiologyStudyCatalogService.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';

export const listRequests = async (req, res, next) => {
  try {
    const result = await radiologyService.listRadiologyRequests(req.user, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getRequestById = async (req, res, next) => {
  try {
    const result = await radiologyService.getRadiologyRequestById(req.user, req.params.id);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const createRequest = async (req, res, next) => {
  try {
    const request = await radiologyService.createRadiologyRequest(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { request } });
  } catch (err) {
    next(err);
  }
};

export const updateRequest = async (req, res, next) => {
  try {
    const request = await radiologyService.updateRadiologyRequest(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { request } });
  } catch (err) {
    next(err);
  }
};

export const updateRequestStatus = async (req, res, next) => {
  try {
    const request = await radiologyService.updateRadiologyRequestStatus(req.user, req.params.id, req.body.status);
    sendSuccess(res, { data: { request } });
  } catch (err) {
    next(err);
  }
};

export const scheduleRequest = async (req, res, next) => {
  try {
    const request = await radiologyService.scheduleRadiology(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { request } });
  } catch (err) {
    next(err);
  }
};

export const completeImaging = async (req, res, next) => {
  try {
    const request = await radiologyService.completeImaging(req.user, req.params.id);
    sendSuccess(res, { data: { request } });
  } catch (err) {
    next(err);
  }
};

export const enterReport = async (req, res, next) => {
  try {
    const result = await radiologyService.enterRadiologyReport(req.user, req.params.id, req.body);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const verifyReport = async (req, res, next) => {
  try {
    const result = await radiologyService.verifyRadiologyReport(req.user, req.params.id);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const reviewRequest = async (req, res, next) => {
  try {
    const request = await radiologyService.reviewRadiologyRequest(req.user, req.params.id);
    sendSuccess(res, { data: { request } });
  } catch (err) {
    next(err);
  }
};

export const correctReport = async (req, res, next) => {
  try {
    const result = await radiologyService.correctRadiologyReport(req.user, req.params.id, req.body);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const uploadFile = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new ApiError(400, 'No file was uploaded');
    }
    const file = await radiologyService.uploadRadiologyFile(req.user, req.params.id, req.file);
    sendSuccess(res, {
      statusCode: 201,
      data: { file: { _id: file._id, name: file.name, mimeType: file.mimeType, size: file.size } },
    });
  } catch (err) {
    next(err);
  }
};

export const getFileUrl = async (req, res, next) => {
  try {
    const result = await radiologyService.getRadiologyFileUrl(req.user, req.params.fileId);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

// ---------------------------------------------------------------------------
// Study catalog
// ---------------------------------------------------------------------------

export const listStudies = async (req, res, next) => {
  try {
    const result = await radiologyStudyCatalogService.listStudyCatalog(req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getStudyById = async (req, res, next) => {
  try {
    const study = await radiologyStudyCatalogService.getStudyCatalogById(req.params.id);
    sendSuccess(res, { data: { study } });
  } catch (err) {
    next(err);
  }
};

export const createStudy = async (req, res, next) => {
  try {
    const study = await radiologyStudyCatalogService.createStudyCatalog(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { study } });
  } catch (err) {
    next(err);
  }
};

export const updateStudy = async (req, res, next) => {
  try {
    const study = await radiologyStudyCatalogService.updateStudyCatalog(req.params.id, req.body, req.user);
    sendSuccess(res, { data: { study } });
  } catch (err) {
    next(err);
  }
};
