import * as consultationService from '../services/consultationService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const list = async (req, res, next) => {
  try {
    const result = await consultationService.listConsultations(req.user, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getById = async (req, res, next) => {
  try {
    const consultation = await consultationService.getConsultationById(req.user, req.params.id);
    sendSuccess(res, { data: { consultation } });
  } catch (err) {
    next(err);
  }
};

export const create = async (req, res, next) => {
  try {
    const consultation = await consultationService.createConsultation(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { consultation } });
  } catch (err) {
    next(err);
  }
};

export const update = async (req, res, next) => {
  try {
    const consultation = await consultationService.updateConsultation(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { consultation } });
  } catch (err) {
    next(err);
  }
};

export const finalize = async (req, res, next) => {
  try {
    const consultation = await consultationService.finalizeConsultation(req.user, req.params.id);
    sendSuccess(res, { data: { consultation } });
  } catch (err) {
    next(err);
  }
};

export const amend = async (req, res, next) => {
  try {
    const consultation = await consultationService.amendConsultation(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { consultation } });
  } catch (err) {
    next(err);
  }
};

export const updatePatientReportConfig = async (req, res, next) => {
  try {
    const consultation = await consultationService.updatePatientReportConfig(
      req.user,
      req.params.id,
      req.body,
    );
    sendSuccess(res, { data: { consultation } });
  } catch (err) {
    next(err);
  }
};

export const getPatientReport = async (req, res, next) => {
  try {
    const report = await consultationService.getPatientConsultationReport(
      req.user,
      req.params.id,
    );
    sendSuccess(res, { data: { report } });
  } catch (err) {
    next(err);
  }
};

