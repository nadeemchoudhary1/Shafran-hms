import * as medicineService from '../services/medicineService.js';
import * as pharmacyInventoryService from '../services/pharmacyInventoryService.js';
import * as prescriptionService from '../services/prescriptionService.js';
import * as medicineIssueService from '../services/medicineIssueService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

// --- Medicines --------------------------------------------------------

export const listMedicines = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await medicineService.listMedicines(req.query) });
  } catch (err) {
    next(err);
  }
};

export const getMedicineById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { medicine: await medicineService.getMedicineById(req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const createMedicine = async (req, res, next) => {
  try {
    const medicine = await medicineService.createMedicine(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { medicine } });
  } catch (err) {
    next(err);
  }
};

export const updateMedicine = async (req, res, next) => {
  try {
    const medicine = await medicineService.updateMedicine(req.params.id, req.body, req.user);
    sendSuccess(res, { data: { medicine } });
  } catch (err) {
    next(err);
  }
};

// --- Batches / inventory ----------------------------------------------

export const listBatches = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await pharmacyInventoryService.listBatches(req.query) });
  } catch (err) {
    next(err);
  }
};

export const getBatchById = async (req, res, next) => {
  try {
    sendSuccess(res, { data: { batch: await pharmacyInventoryService.getBatchById(req.params.id) } });
  } catch (err) {
    next(err);
  }
};

export const addStock = async (req, res, next) => {
  try {
    const result = await pharmacyInventoryService.addStock(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: result });
  } catch (err) {
    next(err);
  }
};

export const updateBatch = async (req, res, next) => {
  try {
    const batch = await pharmacyInventoryService.updateBatch(req.params.id, req.body, req.user);
    sendSuccess(res, { data: { batch } });
  } catch (err) {
    next(err);
  }
};

export const adjustStock = async (req, res, next) => {
  try {
    const result = await pharmacyInventoryService.adjustStock(req.body, req.user);
    sendSuccess(res, { data: result });
  } catch (err) {
    next(err);
  }
};

export const listTransactions = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await pharmacyInventoryService.listTransactions(req.query) });
  } catch (err) {
    next(err);
  }
};

// --- Prescriptions ------------------------------------------------------

export const listPrescriptions = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await prescriptionService.listPrescriptions(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const getPrescriptionById = async (req, res, next) => {
  try {
    const prescription = await prescriptionService.getPrescriptionById(req.user, req.params.id);
    sendSuccess(res, { data: { prescription } });
  } catch (err) {
    next(err);
  }
};

export const createPrescription = async (req, res, next) => {
  try {
    const prescription = await prescriptionService.createPrescription(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { prescription } });
  } catch (err) {
    next(err);
  }
};

export const updatePrescription = async (req, res, next) => {
  try {
    const prescription = await prescriptionService.updatePrescription(req.user, req.params.id, req.body);
    sendSuccess(res, { data: { prescription } });
  } catch (err) {
    next(err);
  }
};

export const finalizePrescription = async (req, res, next) => {
  try {
    const prescription = await prescriptionService.finalizePrescription(req.user, req.params.id);
    sendSuccess(res, { data: { prescription } });
  } catch (err) {
    next(err);
  }
};

// --- Medicine issues ------------------------------------------------------

export const listIssues = async (req, res, next) => {
  try {
    sendSuccess(res, { data: await medicineIssueService.listMedicineIssues(req.user, req.query) });
  } catch (err) {
    next(err);
  }
};

export const getIssueById = async (req, res, next) => {
  try {
    const issue = await medicineIssueService.getMedicineIssueById(req.user, req.params.id);
    sendSuccess(res, { data: { issue } });
  } catch (err) {
    next(err);
  }
};

export const createIssue = async (req, res, next) => {
  try {
    const issue = await medicineIssueService.createMedicineIssue(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { issue } });
  } catch (err) {
    next(err);
  }
};

export const returnMedicine = async (req, res, next) => {
  try {
    const transaction = await medicineIssueService.returnMedicine(req.body, req.user);
    sendSuccess(res, { statusCode: 201, data: { transaction } });
  } catch (err) {
    next(err);
  }
};
