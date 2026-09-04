import * as appointmentService from '../services/appointmentService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listDoctors = async (req, res, next) => {
  try {
    const doctors = await appointmentService.listDoctors();
    sendSuccess(res, { data: { doctors } });
  } catch (err) {
    next(err);
  }
};

export const list = async (req, res, next) => {
  try {
    const result = await appointmentService.listAppointments(req.user, req.query);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const getById = async (req, res, next) => {
  try {
    const appointment = await appointmentService.getAppointmentById(req.user, req.params.id);
    sendSuccess(res, { data: { appointment } });
  } catch (err) {
    next(err);
  }
};

export const create = async (req, res, next) => {
  try {
    const appointment = await appointmentService.createAppointment(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { appointment } });
  } catch (err) {
    next(err);
  }
};

export const reschedule = async (req, res, next) => {
  try {
    const appointment = await appointmentService.rescheduleAppointment(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { appointment } });
  } catch (err) {
    next(err);
  }
};

export const updateStatus = async (req, res, next) => {
  try {
    const appointment = await appointmentService.updateAppointmentStatus(
      req.user,
      req.params.id,
      req.body.status,
    );
    sendSuccess(res, { data: { appointment } });
  } catch (err) {
    next(err);
  }
};
