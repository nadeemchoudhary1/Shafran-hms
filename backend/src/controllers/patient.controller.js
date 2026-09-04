import * as patientService from '../services/patientService.js';
import * as visitService from '../services/visitService.js';
import * as consultationService from '../services/consultationService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const list = async (req, res, next) => {
  try {
    const result = await patientService.listPatients(req.user, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const search = async (req, res, next) => {
  try {
    const result = await patientService.searchPatients(req.user, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getById = async (req, res, next) => {
  try {
    const patient = await patientService.getPatientById(req.user, req.params.id);
    sendSuccess(res, { data: { patient } });
  } catch (err) {
    next(err);
  }
};

export const create = async (req, res, next) => {
  try {
    const patient = await patientService.createPatient(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { patient } });
  } catch (err) {
    next(err);
  }
};

export const update = async (req, res, next) => {
  try {
    const patient = await patientService.updatePatient(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { patient } });
  } catch (err) {
    next(err);
  }
};

export const getVisits = async (req, res, next) => {
  try {
    const visits = await visitService.listVisitsForPatient(req.user, req.params.id);
    sendSuccess(res, { data: { visits } });
  } catch (err) {
    next(err);
  }
};

export const getClinicalHistory = async (req, res, next) => {
  try {
    const history = await consultationService.getPatientClinicalHistory(req.user, req.params.id);
    sendSuccess(res, { data: { history } });
  } catch (err) {
    next(err);
  }
};
