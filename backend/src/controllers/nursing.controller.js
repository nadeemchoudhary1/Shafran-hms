import * as nursingService from '../services/nursingService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listVitals = async (req, res, next) => {
  try {
    const result = await nursingService.listVitals(req.user, req.params.admissionId, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const recordVitals = async (req, res, next) => {
  try {
    const vitals = await nursingService.recordVitals(req.user, req.params.admissionId, req.body);
    sendSuccess(res, { statusCode: 201, data: { vitals } });
  } catch (err) {
    next(err);
  }
};

export const listNotes = async (req, res, next) => {
  try {
    const result = await nursingService.listNursingNotes(req.user, req.params.admissionId, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getNoteById = async (req, res, next) => {
  try {
    const note = await nursingService.getNursingNoteById(req.user, req.params.admissionId, req.params.noteId);
    sendSuccess(res, { data: { note } });
  } catch (err) {
    next(err);
  }
};

export const createNote = async (req, res, next) => {
  try {
    const note = await nursingService.createNursingNote(req.user, req.params.admissionId, req.body);
    sendSuccess(res, { statusCode: 201, data: { note } });
  } catch (err) {
    next(err);
  }
};

export const amendNote = async (req, res, next) => {
  try {
    const note = await nursingService.amendNursingNote(req.user, req.params.admissionId, req.params.noteId, req.body);
    sendSuccess(res, { data: { note } });
  } catch (err) {
    next(err);
  }
};
