import * as ipdWardService from '../services/ipdWardService.js';
import * as admissionService from '../services/admissionService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

// --- Wards ------------------------------------------------------------

export const listWards = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await ipdWardService.listWards(req.query) });
  } catch (err) {
    next(err);
  }
};

export const getWardById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { ward: await ipdWardService.getWardById(req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const createWard = async (req, res, next) => {
  try {
    sendSuccess(res, { statusCode: 201, data: { ward: await ipdWardService.createWard(req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

export const updateWard = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { ward: await ipdWardService.updateWard(req.params.id, req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

// --- Rooms --------------------------------------------------------------

export const listRooms = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await ipdWardService.listRooms(req.query) });
  } catch (err) {
    next(err);
  }
};

export const getRoomById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { room: await ipdWardService.getRoomById(req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const createRoom = async (req, res, next) => {
  try {
    sendSuccess(res, { statusCode: 201, data: { room: await ipdWardService.createRoom(req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

export const updateRoom = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { room: await ipdWardService.updateRoom(req.params.id, req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

// --- Beds -----------------------------------------------------------------

export const listBeds = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await ipdWardService.listBeds(req.query) });
  } catch (err) {
    next(err);
  }
};

export const getBedById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { bed: await ipdWardService.getBedById(req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const createBed = async (req, res, next) => {
  try {
    sendSuccess(res, { statusCode: 201, data: { bed: await ipdWardService.createBed(req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

export const updateBed = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { bed: await ipdWardService.updateBed(req.params.id, req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

// --- Admissions -------------------------------------------------------

export const listAdmissions = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await admissionService.listAdmissions(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const getAdmissionById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { admission: await admissionService.getAdmissionById(req.user, req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const createAdmission = async (req, res, next) => {
  try {
    sendSuccess(res, { statusCode: 201, data: { admission: await admissionService.createAdmission(req.body, req.user) } });
  } catch (err) {
    next(err);
  }
};

export const updateAdmission = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { admission: await admissionService.updateAdmission(req.user, req.params.id, req.body) } });
  } catch (err) {
    next(err);
  }
};

export const updateAdmissionStatus = async (req, res, next) => {
  try {
    const admission = await admissionService.updateAdmissionStatus(req.user, req.params.id, req.body.status);
    sendSuccess(res, { data: { admission } });
  } catch (err) {
    next(err);
  }
};

export const assignBed = async (req, res, next) => {
  try {
    const admission = await admissionService.assignBed(req.user, req.params.id, req.body.bedId);
    sendSuccess(res, { data: { admission } });
  } catch (err) {
    next(err);
  }
};

export const releaseBed = async (req, res, next) => {
  try {
    const admission = await admissionService.releaseCurrentBed(req.user, req.params.id, req.body.reason);
    sendSuccess(res, { data: { admission } });
  } catch (err) {
    next(err);
  }
};

export const transferAdmission = async (req, res, next) => {
  try {
    const admission = await admissionService.transferAdmission(req.user, req.params.id, req.body.bedId, req.body.reason);
    sendSuccess(res, { data: { admission } });
  } catch (err) {
    next(err);
  }
};

export const dischargeAdmission = async (req, res, next) => {
  try {
    const admission = await admissionService.dischargeAdmission(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { admission } });
  } catch (err) {
    next(err);
  }
};

export const listBedAssignments = async (req, res, next) => {
  try {
    const items = await admissionService.listBedAssignmentsForAdmission(req.user, req.params.id);
    sendSuccess(res, { data: { items } });
  } catch (err) {
    next(err);
  }
};
